"""Run against an isolated local test database with licensed models and a synthetic-only threshold."""
import cv2,httpx,uuid,time,os
download=os.environ.get("TEST_DOWNLOAD")=="yes"
from pathlib import Path
api=httpx.Client(base_url='http://127.0.0.1:18080/v1/',trust_env=False,timeout=30)
for i in range(50):
 try:
  if api.get('auth/me').status_code==401: break
 except httpx.ConnectError:pass
 time.sleep(1)
def check(r,status):
 print(r.request.url.path,r.status_code,flush=True)
 assert r.status_code==status
 return r
owner=check(api.post('auth/register',json=dict(email=str(uuid.uuid4())+'@example.com',password=uuid.uuid4().hex)),201).json()
h={'Authorization':'Bearer '+owner['accessToken']}
a='albums/'+check(api.post('albums',headers=h,json={'title':'Synthetic'}),201).json()['id']
raw=Path('ai-service/tests/two-drawings.jpg')
started=time.perf_counter()
job=check(api.post(a+'/jobs',headers=h,files={'file':('a.jpg',raw.read_bytes())},data={'faceConsent':'true'}),202).json()
for _ in range(150):
    job=check(api.get(a+'/jobs/'+job['jobId'],headers=h),200).json()
    if job['status'] not in ['QUEUED','PROCESSING']:
        break
    time.sleep(0.1)
assert job['status']=='INDEXED'
print('Upload through job completion ms',round((time.perf_counter()-started)*1000,1))
pid=job['photoId']
check(api.get(a+'/photos/'+pid,headers=h),403)
check(api.post(a+'/photos',headers=h,files={'file':('b.jpg',raw.read_bytes())}),400)
other=str(uuid.uuid4())
link=check(api.post(a+'/shares',headers=h,json={'allowDownload':download}),201).json()['link']
owner_secret=check(api.post(a+'/scan',headers=h),200).json()['secret']
check(api.get('viewer/photos',headers={'X-Viewer-Token':owner_secret}),403)
secret=link.split('#')[1] if download else owner_secret
c=check(api.post('viewer/challenges',json=dict(secret=secret,consentVersion='research-v1')),200).json()
print('Direction',c['direction'])
im=cv2.imread(str(raw))[:,:260]
frames=[('frames',('f.jpg',cv2.imencode('.jpg',cv2.warpAffine(im,cv2.getRotationMatrix2D((130,160),angle,1),(260,320)))[1].tobytes(),'image/jpeg')) for angle in [0,-24 if c['direction']=='left' else 18,2]]
def submit():return api.post('viewer/verify',data=dict(challengeId=c['challengeId']),files=frames)
started=time.perf_counter()
session=check(submit(),200).json()
print('Verification ms',round((time.perf_counter()-started)*1000,1))
assert session['matchedCount']==1
check(submit(),403)
viewer={'X-Viewer-Token':session['token']}
check(api.get('viewer/session',headers=viewer),200)
check(api.get(a+'/photos',headers=viewer),401)
photos='viewer/photos'
assert check(api.get(a+'/activity',headers=h),200).json()['completedChecks']==int(download)
assert check(api.get(photos,headers=viewer),200).json()==dict(ids=[pid],allowDownload=download)
for kind in ['thumbnail','view','download']:
 path=photos+'/'+pid+'/'+kind
 response=check(api.get(path,headers=viewer),403 if kind=='download' and not download else 200)
 if response.status_code==200:
  assert response.content[:2]==b'\xff\xd8' and 'no-store' in response.headers['cache-control']
 check(api.get(photos+'/'+other+'/'+kind,headers=viewer),404)
check(api.get(path,headers={'X-Viewer-Token':'bad'}),403)
check(api.delete(a+'/photos/'+pid,headers=h),204)
assert not check(api.get(photos,headers=viewer),200).json()['ids']
check(api.get(photos+'/'+pid+'/view',headers=viewer),404)
if not download:
 check(api.post('viewer/challenges',json=dict(secret=link.split('#')[1],consentVersion='research-v1')),200)
 check(api.delete('viewer/session',headers=viewer),204)
check(api.delete(a+'/shares',headers=h),204)
check(api.get('viewer/session',headers=viewer),403)
check(api.get(photos,headers=viewer),403)
check(api.delete('viewer/session',headers=viewer),204)
check(api.delete(a,headers=h),204)
