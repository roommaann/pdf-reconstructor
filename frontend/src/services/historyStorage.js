/**
 * Client-side IndexedDB persistence utility for saving and loading
 * analyzed PDF files and their reconstructed structural analysis.
 */

const DB_NAME = 'PDFReconstructorDB'
const DB_VERSION = 1
const STORE_NAME = 'documents'

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('timestamp', 'timestamp', { unique: false })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/**
 * Save an analyzed document (file blob + analysis result) to IndexedDB.
 */
export async function saveDocumentToHistory(file, result) {
  if (!file || !result) return null

  try {
    const db = await openDB()
    const id = `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
    
    // Convert File to ArrayBuffer for reliable IndexedDB storage
    const arrayBuffer = await file.arrayBuffer()

    const item = {
      id,
      name: file.name,
      size: file.size,
      type: file.type,
      timestamp: Date.now(),
      pageCount: result.page_count || 1,
      elementCount: result.elements?.length || 0,
      tableCount: result.elements?.filter(e => e.type === 'table').length || 0,
      fileData: arrayBuffer,
      result: result,
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.put(item)

      req.onsuccess = () => resolve(item)
      req.onerror = () => reject(req.error)
    })
  } catch (err) {
    console.error('Failed to save document to IndexedDB:', err)
    return null
  }
}

/**
 * Retrieve all document history items (metadata only, excluding large blobs).
 */
export async function getDocumentHistory() {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.getAll()

      req.onsuccess = () => {
        const list = (req.result || []).map(doc => ({
          id: doc.id,
          name: doc.name,
          size: doc.size,
          timestamp: doc.timestamp,
          pageCount: doc.pageCount,
          elementCount: doc.elementCount,
          tableCount: doc.tableCount,
        })).sort((a, b) => b.timestamp - a.timestamp)
        resolve(list)
      }
      req.onerror = () => reject(req.error)
    })
  } catch (err) {
    console.error('Failed to get document history:', err)
    return []
  }
}

/**
 * Load full document by ID (reconstitutes File object + result).
 */
export async function loadDocumentFromHistory(id) {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(id)

      req.onsuccess = () => {
        const item = req.result
        if (!item) {
          resolve(null)
          return
        }

        const file = new File([item.fileData], item.name, {
          type: item.type || 'application/pdf',
          lastModified: item.timestamp,
        })

        resolve({
          file,
          result: item.result,
          id: item.id,
        })
      }
      req.onerror = () => reject(req.error)
    })
  } catch (err) {
    console.error('Failed to load document from IndexedDB:', err)
    return null
  }
}

/**
 * Delete a document from history.
 */
export async function deleteDocumentFromHistory(id) {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.delete(id)
      req.onsuccess = () => resolve(true)
      req.onerror = () => reject(req.error)
    })
  } catch (err) {
    console.error('Failed to delete document from history:', err)
    return false
  }
}

/**
 * Clear all history items.
 */
export async function clearAllHistory() {
  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.clear()
      req.onsuccess = () => resolve(true)
      req.onerror = () => reject(req.error)
    })
  } catch (err) {
    console.error('Failed to clear history:', err)
    return false
  }
}
