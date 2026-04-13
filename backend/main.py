import math
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import cv2
import numpy as np

app = FastAPI(title="Physics MR Lab API")

app.add_middleware(
    CORSMiddleware, 
    allow_origins=["*"], 
    allow_credentials=True, 
    allow_methods=["*"], 
    allow_headers=["*"]
)

def snells_law_vector(incident_vec, normal_vec, n1, n2):
    # incident_vec and normal_vec are normalized numpy arrays
    cosI = -np.dot(incident_vec, normal_vec)
    if cosI < 0:
        normal_vec = -normal_vec
        cosI = -cosI
    eta = n1 / n2
    sinT2 = eta * eta * (1.0 - cosI * cosI)
    if sinT2 > 1.0:
        return None # Total Internal Reflection
    cosT = math.sqrt(1.0 - sinT2)
    refracted_vec = eta * incident_vec + (eta * cosI - cosT) * normal_vec
    return refracted_vec / np.linalg.norm(refracted_vec)

def line_intersection(p1, p2, p3, p4):
    # Intersection of line segment p1-p2 and p3-p4
    x1, y1 = p1
    x2, y2 = p2
    x3, y3 = p3
    x4, y4 = p4
    denom = (x1 - x2)*(y3 - y4) - (y1 - y2)*(x3 - x4)
    if denom == 0:
        return None
    t = ((x1 - x3)*(y3 - y4) - (y1 - y3)*(x3 - x4)) / denom
    u = -((x1 - x2)*(y1 - y3) - (y1 - y2)*(x1 - x3)) / denom
    if 0 <= t <= 1 and 0 <= u <= 1:
        return (x1 + t*(x2 - x1), y1 + t*(y2 - y1))
    return None

@app.get("/")
def read_root():
    return {"message": "Welcome to Physics MR Lab API"}

@app.post("/api/analyze")
async def analyze_image(file: UploadFile = File(...)):
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None: 
        return {"error": "Invalid format"}
    
    h, w = img.shape[:2]

    # --- 1. Shape Detection using Contours, Moments, Hull ---
    # Enhanced Preprocessing
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blurred, 100, 200) # Higher threshold
    
    # HoughLinesP to exclusively pick out strong physical linear features
    # Ignore standalone small noise/laser scattering that fails to form strong lines
    hough_lines = cv2.HoughLinesP(edges, 1, np.pi/180, threshold=40, minLineLength=40, maxLineGap=15)
    line_mask = np.zeros_like(edges)
    
    if hough_lines is not None:
        for line in hough_lines:
            x1, y1, x2, y2 = line[0]
            # Draw with thickness to ensure solid perimeter construction
            cv2.line(line_mask, (x1, y1), (x2, y2), 255, 3)

    # Morphological Close to connect line segments into a closed polygon contour
    kernel = np.ones((7, 7), np.uint8) # 7x7 kernel
    closed = cv2.morphologyEx(line_mask, cv2.MORPH_CLOSE, kernel)
    
    contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    
    shape_type = "Unknown"
    vertices = []
    poly_pts = []
    shape_data = None
    
    def angle_cos(p0, p1, p2):
        d1, d2 = (p0 - p1).astype('float32'), (p2 - p1).astype('float32')
        return abs(np.dot(d1, d2) / (np.linalg.norm(d1) * np.linalg.norm(d2) + 1e-8))

    def angle_between_lines(pt1, pt2, pt3, pt4):
        d1, d2 = (pt2 - pt1).astype('float32'), (pt4 - pt3).astype('float32')
        cos_theta = np.dot(d1, d2) / (np.linalg.norm(d1) * np.linalg.norm(d2) + 1e-8)
        return math.degrees(math.acos(np.clip(cos_theta, -1.0, 1.0)))

    if contours:
        best_rect = None
        best_area = 0
        img_area = w * h
        
        for glass_contour in contours:
            contour_area = cv2.contourArea(glass_contour)
            # Area > image_area * 5%
            if contour_area < img_area * 0.05:
                continue
                
            rect = cv2.minAreaRect(glass_contour)
            rect_w, rect_h = rect[1]
            if rect_w == 0 or rect_h == 0:
                continue
            
            # Aspect ratio 0.3 < width / height < 3
            aspect_ratio = rect_w / rect_h
            if not (0.3 < aspect_ratio < 3):
                continue
                
            # Extent > 0.85
            rect_area = rect_w * rect_h
            extent = contour_area / rect_area
            if extent <= 0.85:
                continue
                
            # ApproxPolyDP epsilon = 0.02 * perimeter
            epsilon = 0.02 * cv2.arcLength(glass_contour, True)
            approx = cv2.approxPolyDP(glass_contour, epsilon, True)
            
            # Exactly 4 vertices
            if len(approx) != 4:
                continue
                
            # Convexity
            if not cv2.isContourConvex(approx):
                continue
                
            # 4 angles close to 90 degrees
            cosines = [angle_cos(approx[i][0], approx[(i+1)%4][0], approx[(i+2)%4][0]) for i in range(4)]
            if max(cosines) >= 0.2:
                continue
                
            # Opposite sides parallel (< 10 deg)
            angle02 = angle_between_lines(approx[0][0], approx[1][0], approx[3][0], approx[2][0])
            angle13 = angle_between_lines(approx[1][0], approx[2][0], approx[0][0], approx[3][0])
            
            def is_parallel(a):
                return a < 10 or abs(a - 180) < 10
                
            if not (is_parallel(angle02) and is_parallel(angle13)):
                continue
                
            # Conflict resolution: keep maximum area
            if contour_area > best_area:
                best_area = contour_area
                best_rect = rect
                best_approx = approx
        
        # If we found a valid rectangle contour
        if best_rect is not None:
            shape_type = "Rectangle"
            
            rect_w, rect_h = best_rect[1]
            shape_data = {
                "type": "rectangle",
                "cx": best_rect[0][0] / w,
                "cy": best_rect[0][1] / h,
                "width": rect_w / w,
                "height": rect_h / h,
                "rotation": best_rect[2],
                "angle": best_rect[2] 
            }
            
            # Set vertices for fallback usage
            for i in range(4):
                pt = best_approx[i][0]
                poly_pts.append((float(pt[0]), float(pt[1])))
                vertices.append({"x": float(pt[0])/w, "y": float(pt[1])/h})
            
            # Center of mass calculation for ray raycasting validation
            M = cv2.moments(best_approx)
            cx = int(M['m10']/M['m00']) if M['m00'] != 0 else w//2
            cy = int(M['m01']/M['m00']) if M['m00'] != 0 else h//2
        else:
            cx, cy = w//2, h//2
        
    # --- 2. Light Ray Detection (Laser lines) using HoughLinesP & Red Mask ---
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    # Red has two ranges in HSV (wrap around)
    mask1 = cv2.inRange(hsv, np.array([0, 70, 50]), np.array([10, 255, 255]))
    mask2 = cv2.inRange(hsv, np.array([170, 70, 50]), np.array([180, 255, 255]))
    mask = mask1 | mask2
    
    lines = cv2.HoughLinesP(mask, 1, np.pi/180, threshold=50, minLineLength=30, maxLineGap=10)
    
    incident_ray = None
    refracted_ray = None
    intersection_pt = None
    incident_angle = 0.0
    refracted_angle = None
    
    if lines is not None and poly_pts:
        longest_line = None
        max_len = 0
        for line in lines:
            x1, y1, x2, y2 = line[0]
            length = math.hypot(x2-x1, y2-y1)
            if length > max_len:
                max_len = length
                # Orient vector toward the glass block's center of mass (cx, cy)
                d1 = math.hypot(cx - x1, cy - y1)
                d2 = math.hypot(cx - x2, cy - y2)
                if d1 > d2:  # p1 is further from center, so ray travels p1 -> p2
                    longest_line = (np.array([x1, y1]), np.array([x2, y2]))
                else:
                    longest_line = (np.array([x2, y2]), np.array([x1, y1]))
        
        if longest_line is not None:
            p1, p2 = longest_line
            v = p2 - p1
            v_dir = v / (np.linalg.norm(v) + 1e-8)
            
            p_far = p2 + v_dir * max(w, h)
            
            # --- 3. Physics Intersection & Refraction Fitting ---
            best_intersection = None
            best_normal = None
            min_dist = float('inf')
            
            for i in range(len(poly_pts)):
                edge_p1 = np.array(poly_pts[i])
                edge_p2 = np.array(poly_pts[(i+1)%len(poly_pts)])
                
                intersect = line_intersection(p1, p_far, edge_p1, edge_p2)
                if intersect is not None:
                    dist = math.hypot(intersect[0]-p1[0], intersect[1]-p1[1])
                    if dist < min_dist:
                        min_dist = dist
                        best_intersection = intersect
                        # Normal vector (-dy, dx) facing outward or inward
                        edge_dir = edge_p2 - edge_p1
                        best_normal = np.array([-edge_dir[1], edge_dir[0]])
                        best_normal = best_normal / (np.linalg.norm(best_normal) + 1e-8)
            
            if best_intersection is not None:
                incident_ray = [
                    {"x": float(p1[0])/w, "y": float(p1[1])/h},
                    {"x": float(best_intersection[0])/w, "y": float(best_intersection[1])/h}
                ]
                
                if np.dot(v_dir, best_normal) > 0:
                    best_normal = -best_normal
                
                cos_theta1 = np.clip(np.dot(-v_dir, best_normal), -1.0, 1.0)
                incident_angle = math.degrees(math.acos(cos_theta1))
                
                refract_dir = snells_law_vector(v_dir, best_normal, 1.0, 1.5)
                if refract_dir is not None:
                    cos_theta2 = np.clip(np.dot(-refract_dir, best_normal), -1.0, 1.0)
                    refracted_angle = math.degrees(math.acos(cos_theta2))
                    
                    # Assume refraction stops roughly inside visually (just extend a bit)
                    p_end = np.array(best_intersection) + refract_dir * max(w, h) * 0.15
                    refracted_ray = [
                        {"x": float(best_intersection[0])/w, "y": float(best_intersection[1])/h},
                        {"x": float(p_end[0])/w, "y": float(p_end[1])/h}
                    ]

    return {
        "status": "success",
        "data": {
            "shape_type": shape_type,
            "shape_data": shape_data,
            "vertex_count": len(vertices),
            "vertices": vertices,
            "refractive_index": 1.5,
            "incident_angle": incident_angle,
            "refracted_angle": refracted_angle,
            "incident_ray": incident_ray,
            "refracted_ray": refracted_ray
        }
    }