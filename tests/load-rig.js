import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Keep the shipped skin and animation data. Skip browser-only image decoding.
export async function loadRig(name) {
  const bytes = await readFile(new URL('../assets/character/'+name+'.glb',import.meta.url))
  const size = bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.toString('utf8',20,20+size))
  delete doc.images
  delete doc.textures
  delete doc.materials
  for (const mesh of doc.meshes) for (const prim of mesh.primitives) delete prim.material
  bytes.write(JSON.stringify(doc).padEnd(size),20,size)
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
}
