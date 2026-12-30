"""Estimate relative inverse depth offline. Input PNGs from the supplied shot only."""
import os, sys
os.environ["HF_HUB_OFFLINE"]="1"
from pathlib import Path
from PIL import Image
import numpy as np
import torch
from transformers import AutoImageProcessor, AutoModelForDepthEstimation

folder=Path(sys.argv[1])
model_id="depth-anything/Depth-Anything-V2-Small-hf"
proc=AutoImageProcessor.from_pretrained(model_id, local_files_only=True)
net=AutoModelForDepthEstimation.from_pretrained(model_id, local_files_only=True).cuda().eval()
print(torch.cuda.get_device_name(),flush=True)
(folder/'depth').mkdir(exist_ok=True)
order=list(dict.fromkeys([0,16,24,35,58,81,103,119,140,170,180,181,187,201,212,232,267,315,340,360]+list(range(361))))
with torch.inference_mode():
 for i in range(0,len(order),4):
    ids=order[i:i+4]
    batch=[Image.open(folder/'frames'/f'{f:03}.png').convert('RGB') for f in ids]
    tensors=proc(images=batch,return_tensors='pt')['pixel_values'].cuda()
    with torch.autocast('cuda',dtype=torch.float16):
        pred=net(pixel_values=tensors).predicted_depth
    for f,d in zip(ids,pred.float().cpu().numpy()):
        np.save(folder/'depth'/f'{f:03}.npy',d)
    if i%20==0: print(ids,d.shape,d.min(),d.max(),flush=True)
