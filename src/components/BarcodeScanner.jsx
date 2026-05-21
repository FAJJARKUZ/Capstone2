import { useState, useEffect, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Button } from './ui/Button'

export function BarcodeScanner({ onScan, onClose }) {
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState('')
  const [readerId] = useState(`qr-${Date.now()}-${Math.random()}`)
  const scannerRef = useRef(null)
  const containerRef = useRef(null)

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(err => console.error('Cleanup error:', err))
      }
    }
  }, [])

  async function startScan() {
    setError('')
    console.log('Starting scan with element ID:', readerId)
    
    if (!containerRef.current) {
      setError('Camera element not found')
      return
    }

    try {
      const scanner = new Html5Qrcode(readerId)
      scannerRef.current = scanner

      // Set configuration
      const config = {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.0,
        disableFlip: false
      }

      await scanner.start(
        { facingMode: 'environment' },
        config,
        (decodedText) => {
          console.log('✅ Barcode decoded:', decodedText)
          setScanning(false)
          if (onScan) {
            onScan(decodedText)
          }
          scanner.stop().catch(() => {})
        },
        (errorMessage) => {
          // Suppress frequent "not found" errors during scanning
        }
      )
      
      setScanning(true)
      console.log('Scanner started successfully')
    } catch (e) {
      console.error('Scan start error:', e)
      setError(`Camera Error: ${e.message || 'Cannot access camera'}`)
    }
  }

  async function stopScan() {
    try {
      if (scannerRef.current) {
        const isScanning = await scannerRef.current.isScanning()
        if (isScanning) {
          await scannerRef.current.stop()
        }
        setScanning(false)
      }
    } catch (e) {
      console.error('Stop error:', e)
      setScanning(false)
    }
  }

  async function handleClose() {
    await stopScan()
    onClose?.()
  }

  return (
    <div className="rounded-2xl bg-white p-6 shadow-2xl max-w-lg w-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-800">Scan Barcode</h3>
        <button
          type="button"
          onClick={handleClose}
          className="text-2xl text-gray-400 hover:text-gray-600 font-bold"
        >
          ✕
        </button>
      </div>

      <div
        id={readerId}
        ref={containerRef}
        className="w-full bg-gray-900 rounded-lg overflow-hidden mb-4"
        style={{ aspectRatio: '1 / 1', minHeight: '280px' }}
      />

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        {!scanning ? (
          <button
            type="button"
            onClick={startScan}
            className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
          >
            Start Camera
          </button>
        ) : (
          <button
            type="button"
            onClick={stopScan}
            className="flex-1 px-4 py-2 bg-gray-400 hover:bg-gray-500 text-white rounded font-medium"
          >
            Stop
          </button>
        )}
        <button
          type="button"
          onClick={handleClose}
          className="flex-1 px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded font-medium"
        >
          Close
        </button>
      </div>

      <p className="text-xs text-gray-500 mt-4 text-center">
        {scanning ? 'Point camera at barcode...' : 'Click "Start Camera" to begin scanning'}
      </p>
    </div>
  )
}
