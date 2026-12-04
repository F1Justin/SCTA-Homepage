"""Triangulate a clipped height field, close its sidewalls and write glTF 2.0."""
from collections import Counter
from io import BytesIO
import json
import struct
import numpy as np
from PIL import Image
from scipy import ndimage as nd


def export(path, mask, height, colors):
    step = 7
    rows, cols = mask.shape
    dist = nd.distance_transform_edt(mask) - nd.distance_transform_edt(~mask)
    coords, lookup, faces = [], {}, []
    edges = Counter()

    def vertex(p):
        key = (round(p[0], 3), round(p[1], 3))
        if key not in lookup:
            lookup[key] = len(coords)
            coords.append(key)
        return lookup[key]

    # Clip the regular mesh to the zero contour. Shared boundary intersections
    # are keyed on source-image coordinates so adjacent faces meet exactly.
    for y in range(0, rows-step, step):
        for x in range(0, cols-step, step):
            corners = [(x,y), (x,y+step), (x+step,y+step), (x+step,y)]
            values = [dist[j,i] for i,j in corners]
            if max(values) <= 0:
                continue
            for triangle in [(0,1,2), (0,2,3)]:
                polygon = []
                for k,i in enumerate(triangle):
                    j=triangle[(k+1)%3]
                    a,b=corners[i],corners[j]
                    if values[i]>0:
                        polygon.append(vertex(a))
                    if (values[i]>0)!=(values[j]>0):
                        t=values[i]/(values[i]-values[j])
                        polygon.append(vertex((a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]))))
                for k in range(1,len(polygon)-1):
                    tri=(polygon[0],polygon[k],polygon[k+1])
                    faces.append(tri)
                    for a,b in zip(tri,tri[1:]+tri[:1]):
                        if edges[b,a]:
                            del edges[b,a]
                        else:
                            edges[a,b]+=1
    xy = np.array(coords)
    u,v = xy.T
    h = nd.map_coordinates(height, [v,u],order=1)
    gy,gx = np.gradient(nd.gaussian_filter(height, .9))
    dx=nd.map_coordinates(gx,[v,u],order=1)
    dy=nd.map_coordinates(gy,[v,u],order=1)
    front=np.column_stack((u-cols/2,rows/2-v,h+8)) / rows
    back=front.copy()
    back[:,2]=-7/rows
    count=len(front)
    positions=list(front)+list(back)
    normals=list(np.column_stack((-dx,dy,np.ones(count))))+[[0,0,-1]]*count
    uv = list(np.column_stack((u/cols,v/rows)))+[[0,0]]*count
    triangles=faces+[(count+c,count+b,count+a) for a,b,c in faces]
    for a,b in edges:
        start=len(positions)
        segment=front[b]-front[a]
        outward=[segment[1],-segment[0],0]
        positions.extend([front[a],front[b],back[a],back[b]])
        normals.extend([outward]*4)
        uv.extend([[0,0]]*4)
        triangles.extend([(start,start+2,start+1),(start+1,start+2,start+3)])
    normals=np.asarray(normals)
    normals/=np.linalg.norm(normals,axis=1)[:,None]
    # Pad outside the silhouette with brass so edge filtering samples metal.
    texture=colors.copy()
    texture[~mask] = [162,117,62]
    tex=Image.fromarray(texture.astype(np.uint8)).quantize(colors=128)
    png=BytesIO()
    tex.save(png,format='PNG',optimize=True)
    data=bytearray()
    views=[]
    def add_view(raw):
        data.extend(b'\0'*(-len(data)%4))
        views.append(dict(buffer=0,byteOffset=len(data),byteLength=len(raw)))
        data.extend(raw)
        return len(views)-1
    arrays=[np.asarray(positions,'<f4'),np.asarray(normals,'<f4'),np.asarray(uv,'<f4'),np.asarray(triangles,'<u4').ravel()]
    access=[]
    for arr,kind,typ in zip(arrays,['VEC3','VEC3','VEC2','SCALAR'],[5126,5126,5126,5125]):
        access.append(dict(bufferView=add_view(arr.tobytes()),componentType=typ,count=len(arr),type=kind))
    access[0].update(min=arrays[0].min(0).tolist(),max=arrays[0].max(0).tolist())
    pic=add_view(png.getvalue())
    doc=dict(asset=dict(version="2.0",generator="SCTA · Alice and the Grimoire"),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3,material=0)])],materials=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=.29,roughnessFactor=.35))],textures=[dict(source=0)],images=[dict(bufferView=pic,mimeType="image/png")],buffers=[dict(byteLength=len(data))],bufferViews=views,accessors=access)
    header=json.dumps(doc,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    data+=b'\0'*(-len(data)%4)
    path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(header)+len(data))+struct.pack('<I4s',len(header),b'JSON')+header+struct.pack('<I4s',len(data),b'BIN\0')+data)
