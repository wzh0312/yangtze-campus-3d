from __future__ import annotations

import math
import bmesh
import bpy
from mathutils import Matrix, Vector

from collections import deque

def _aabb_touch(a, b, tol: float = 0.08) -> bool:
    return (
        a[0] <= b[3] + tol and a[3] >= b[0] - tol and
        a[1] <= b[4] + tol and a[4] >= b[1] - tol and
        a[2] <= b[5] + tol and a[5] >= b[2] - tol
    )


def _floating_subpart_check(obj: bpy.types.Object, tol: float = 0.10) -> list[dict]:
    """Return list of floating connected component islands inside obj (local/world z)."""
    mesh = obj.data
    if not mesh.vertices:
        return []
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    mat_w = obj.matrix_world
    # Build connected vertex islands
    visited = [False] * len(bm.verts)
    islands = []
    for v in bm.verts:
        if visited[v.index]:
            continue
        q = deque([v])
        visited[v.index] = True
        xs, ys, zs = [], [], []
        while q:
            cur = q.popleft()
            wc = mat_w @ cur.co
            xs.append(wc.x)
            ys.append(wc.y)
            zs.append(wc.z)
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if not visited[ov.index]:
                    visited[ov.index] = True
                    q.append(ov)
        islands.append((min(xs), min(ys), min(zs), max(xs), max(ys), max(zs), len(zs)))
    bm.free()

    n = len(islands)
    if n <= 1:
        return [] if (n == 0 or islands[0][2] <= 0.22) else [{"obj": obj.name, "min_z": round(islands[0][2], 3), "verts": islands[0][6]}]

    # Union-find / BFS merging physically touching AABBs
    adj = [[] for _ in range(n)]
    for i in range(n):
        ai = islands[i]
        for j in range(i + 1, n):
            if _aabb_touch(ai, islands[j], tol=tol):
                adj[i].append(j)
                adj[j].append(i)

    # Mark grounded islands + propagate support through touching graph
    grounded = [isl[2] <= 0.22 for isl in islands]
    q = deque([i for i, g in enumerate(grounded) if g])
    while q:
        cur = q.popleft()
        for nb in adj[cur]:
            if not grounded[nb]:
                grounded[nb] = True
                q.append(nb)

    bad = []
    for i, g in enumerate(grounded):
        if not g:
            ai = islands[i]
            bad.append({
                "obj": obj.name,
                "min_z": round(ai[2], 3),
                "max_z": round(ai[5], 3),
                "center": [round(0.5 * (ai[0] + ai[3]), 2), round(0.5 * (ai[1] + ai[4]), 2)],
                "verts": ai[6],
            })
    return bad
