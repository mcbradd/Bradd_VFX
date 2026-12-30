"""Resolve the one point contact in the Ashfall film UV cage."""
import numpy as np


def clean(source, f):
    # Two separate thigh surfaces touch at a single welded point.
    # Their UV charts already use separate indices. Retract the smaller
    # three-face fan toward its rim without moving the other surface.
    if source.shape != (79363, 3) or f.shape != (113496, 3):
        raise ValueError("Expected the Ashfall film UV cage")
    if not np.array_equal(source[12012], source[15767]):
        raise ValueError("Expected the coincident thigh vertices")
    if not np.array_equal(np.flatnonzero((f == 15767).any(axis=1)),
                          [15494, 15495, 15497]):
        raise ValueError("Unexpected thigh fan")
    rim = source[15768:15771].mean(axis=0)
    source[15767] += (rim - source[15767]) * .05
    return f.copy()


def collar(f):
    """Orient two shared diagonals across the joint folds after fitting."""
    f=f.copy()
    for i,j in ((43156,43163),(66520,67194)):
        a,b,c=f[i]
        d,=set(f[j])-set(f[i])
        assert a in f[j] and b in f[j] and c not in f[j]
        f[i]=a,d,c
        f[j]=b,c,d
    return f
