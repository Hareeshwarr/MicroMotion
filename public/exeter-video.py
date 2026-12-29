"""Offline, fixed-camera horizontal marker tracking. Use constant-rate video."""
import argparse
import csv
import math
import cv2

def track(path, scale, roi=None, threshold=.85, prefix='marker'):
    if not math.isfinite(scale) or scale <= 0 or not 0 < threshold <= 1:
        raise ValueError("Use a positive scale and a threshold in (0, 1].")
    camera = cv2.VideoCapture(path)
    try:
        fps = camera.get(cv2.CAP_PROP_FPS)
        ok, first = camera.read()
        if not ok or not math.isfinite(fps) or fps <= 0:
            raise ValueError("Cannot decode video or read its frame rate.")
        if roi is None:
            roi = cv2.selectROI('Choose a unique marker', first, False)
            cv2.destroyAllWindows()
        x,y,w,h = roi
        if min(x,y)<0 or min(w,h)<5 or x+w>first.shape[1] or y+h>first.shape[0]:
            raise ValueError("Choose a marker inside the frame.")
        patch = cv2.cvtColor(first[y:y+h,x:x+w], cv2.COLOR_BGR2GRAY)
        if patch.std()<8:
            raise ValueError("Marker needs more contrast.")
        frame, i = first, 0
        with open(prefix+'.csv','x',newline='') as data, open(prefix+'-audit.csv','x',newline='') as audit:
            out, log = csv.writer(data), csv.writer(audit)
            out.writerow(['time_s','position_mm'])
            log.writerow(['frame','time_s','x_px','score','accepted'])
            while ok:
                image = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                scores = cv2.matchTemplate(image, patch, cv2.TM_CCOEFF_NORMED)
                _, score, _, (px,py) = cv2.minMaxLoc(scores)
                scores[max(0,py-h):py+h+1,max(0,px-w):px+w+1] = -1
                accepted = score>=threshold and score-float(scores.max())>.03
                log.writerow([i,i/fps,px,score,int(accepted)])
                if accepted:
                    out.writerow([i/fps,(px-x)*scale])
                ok, frame = camera.read()
                i += 1
    finally:
        camera.release()

if __name__=='__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('video')
    p.add_argument('--mm-per-pixel',type=float,required=True)
    p.add_argument('--roi',nargs=4,type=int,metavar=('X','Y','W','H'))
    p.add_argument('--threshold',type=float,default=.85)
    p.add_argument('--prefix',default='marker')
    a = p.parse_args()
    track(a.video,a.mm_per_pixel,a.roi,a.threshold,a.prefix)
