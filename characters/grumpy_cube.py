"""Six planted waddle steps, a high turn in the air and a flat slam."""
from math import cos, pi, radians, sin
from mathutils import Quaternion
import numpy as np

STEPS, BEAT, STRIDE = 6, 18, .27
WALK = STEPS * BEAT
LAUNCH, TOP, DROP, LAND, END = WALK+16, WALK+41, WALK+50, WALK+64, WALK+93


def ease(x):
    t = np.clip(x, 0, 1)
    return t*t*(3-2*t)


def ankle_weights(pos, body):
    # Positive X foot shares a narrow join with the belly. Protect the
    # surrounding belly and the sole on opposite sides of that join.
    x, y, z = pos.T
    return body*ease((-.354-y)/.043)*ease((x-.072)/.055)*ease((.245-abs(z-.05))/.066)


def animate(rig, joints, h):
    bones = rig.pose.bones
    # Frame, vertical scale and arm spread in degrees. Keep the crown
    # level at the apex before accelerating into a short, deep impact.
    keys = [(0,1,0), (WALK,1,0), (LAUNCH-5,.80,22), (LAUNCH,1.11,-8),
            (TOP,1,54), (DROP,.96,65), (LAND-1,1.08,35), (LAND,1,32),
            (LAND+3,.716,59), (LAND+7,.76,46), (LAND+14,1.045,-5),
            (LAND+20,.986,3), (END,1,0)]
    for frame in range(END+1):
        (a, sa, aa), (b, sb, ab) = next((u,v) for u,v in zip(keys,keys[1:]) if v[0]>=frame)
        t = ease((frame-a)/(b-a))
        sy, spread = sa+(sb-sa)*t, aa+(ab-aa)*t
        step = min(frame//BEAT, STEPS-1)
        phase = min(frame/BEAT-step, 1.)
        sway = sin(pi*phase)**2 if frame < WALK else 0.
        support = -1 if step%2 == 0 else 1
        roll = -support*radians(13)*sway
        lift = 0.
        if LAUNCH < frame < TOP:
            lift = 1-((TOP-frame)/(TOP-LAUNCH))**2
        elif TOP <= frame <= DROP:
            lift = 1.
        elif DROP < frame < LAND:
            lift = 1-((frame-DROP)/(LAND-DROP))**2
        bones['Root'].location.y = 2.25*lift
        # Pivot around the supporting sole, leaving both feet independent.
        width = sy**-.5
        pivot = support*.222
        bones['Body'].location = (pivot*(1-cos(roll))-h*sin(roll),
                                  (h-.055)*(sy-1)+h*(cos(roll)-1)-pivot*sin(roll),0)
        bones['Body'].rotation_quaternion = Quaternion((0,0,1),roll)
        bones['Squash'].scale = (width,sy,width)
        bones['Face'].location.z = .395*(width-1)
        # Each inside step goes from half a stride ahead to half behind.
        # Start and end at neutral so both feet land square.
        start = .5 if step else 0.
        stop = -.5 if step < STEPS-1 else 0.
        stride = STRIDE*(start+(stop-start)*ease(phase))
        for sign, side in [(1,'L'),(-1,'R')]:
            arm = bones['Arm'+side]
            x,y,z = joints[arm.name][1]
            arm.location = (x*(width-1),(y-h)*(sy-1),z*(width-1))
            planted = sign == support
            swing = (1 if planted else -1)*23*sin(2*pi*phase) if frame < WALK else 0.
            arm.rotation_quaternion = (Quaternion((0,0,1),radians(sign*(spread+13*sway))) @
                                       Quaternion((1,0,0),radians(swing-18*lift)))
            foot = bones['Foot'+side]
            foot.location = (0, (.095*sway if not planted else 0)+.038*lift,
                             stride if planted else -stride)
            foot.rotation_quaternion = Quaternion((1,0,0),radians(9*lift-8*(not planted)*sway))
        for bone in bones:
            for prop in ('location','rotation_quaternion','scale'):
                bone.keyframe_insert(prop, frame=frame)
    rig.animation_data.action.name = 'WaddleSlam'
    return LAUNCH, LAND, END
