import fs from 'fs'
import path from 'path'

const publicDir = path.resolve('public')
const appDir = path.resolve('app')
const componentsDir = path.resolve('components')

// Collect all existing files in public recursively with their exact case-sensitive relative paths
function getAllFiles(dir: string, base = ''): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  let files: string[] = []
  for (const entry of entries) {
    const rel = path.posix.join(base, entry.name)
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files = files.concat(getAllFiles(full, rel))
    } else {
      files.push(rel)
    }
  }
  return files
}

const existingPublicFiles = new Set(getAllFiles(publicDir))

// Scan code files for static paths starting with /
const fileExtensions = ['.tsx', '.ts', '.jsx', '.js', '.css']
function scanCode(dir: string): string[] {
  let files: string[] = []
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files = files.concat(scanCode(full))
    } else if (fileExtensions.some(ext => entry.name.endsWith(ext))) {
      files.push(full)
    }
  }
  return files
}

const codeFiles = [...scanCode(appDir), ...scanCode(componentsDir)]

// Regex to find paths like '/assets/...' or '/icon-transparent.png' or '/anything.png'
const pathRegex = /(?:src=|url\(['"]?|['"`])(\/(?:assets|images|icons|[a-zA-Z0-9_\-\.\/]+?\.(?:png|webp|jpg|jpeg|svg|gif|ico)))(?:['"`\)\?#])/g

const referencedAssets = new Map<string, string[]>()

for (const codeFile of codeFiles) {
  const content = fs.readFileSync(codeFile, 'utf-8')
  let match
  while ((match = pathRegex.exec(content)) !== null) {
    let assetPath = match[1]
    if (assetPath.startsWith('/api') || assetPath.startsWith('/_next') || assetPath.startsWith('/http')) continue
    // strip leading slash
    const relativeAsset = assetPath.replace(/^\//, '')
    if (!referencedAssets.has(relativeAsset)) {
      referencedAssets.set(relativeAsset, [])
    }
    const relCodeFile = path.relative(process.cwd(), codeFile)
    referencedAssets.get(relativeAsset)!.push(relCodeFile)
  }
}

const missingAssets: { path: string; referencedIn: string[] }[] = []
const matchedAssets: string[] = []

for (const [asset, callers] of referencedAssets.entries()) {
  if (!existingPublicFiles.has(asset)) {
    // Check if case mismatch
    const lowerMatch = Array.from(existingPublicFiles).find(f => f.toLowerCase() === asset.toLowerCase())
    if (lowerMatch) {
      console.warn(`[CASE MISMATCH] Referenced: "${asset}", Actual on disk: "${lowerMatch}"`)
    }
    missingAssets.push({ path: asset, referencedIn: callers })
  } else {
    matchedAssets.push(asset)
  }
}

console.log(JSON.stringify({
  totalAssetsReferenced: referencedAssets.size,
  matchedAssetsCount: matchedAssets.length,
  missingAssetsCount: missingAssets.length,
  missingAssets: missingAssets.slice(0, 20)
}, null, 2))
