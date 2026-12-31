import ctypes,threading,base64,io,winreg,shutil,os,urllib.request,subprocess,time
from ctypes import wintypes as wt
from tkinter import messagebox,simpledialog
class Blob(ctypes.Structure):
 _fields_=[('size',wt.DWORD),('data',ctypes.c_void_p)]
def protect(data,decode=False):
 b=ctypes.create_string_buffer(data);a=Blob(len(data),ctypes.addressof(b));z=Blob()
 fn=ctypes.windll.crypt32.CryptUnprotectData if decode else ctypes.windll.crypt32.CryptProtectData
 if not fn(ctypes.byref(a),None,None,None,None,1,ctypes.byref(z)):raise ctypes.WinError()
 try:return ctypes.string_at(z.data,z.size)
 finally:ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(z.data))
