import Modal from './Modal'
import { AlertTriangle, Loader2 } from 'lucide-react'

export default function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirmer', loading = false }) {
  return (
    <Modal open={open} onClose={loading ? () => {} : onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start space-x-3">
        <div className="w-10 h-10 rounded-xl bg-red-50 text-red-500 flex items-center justify-center flex-shrink-0">
          <AlertTriangle size={20} />
        </div>
        <p className="text-sm text-gray-600 leading-relaxed pt-1.5">{message}</p>
      </div>
      <div className="flex items-center justify-end space-x-3 mt-6">
        <button
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className="flex items-center space-x-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-red-500 to-rose-600 text-white hover:shadow-lg hover:shadow-red-500/25 transition-all disabled:opacity-60"
        >
          {loading && <Loader2 size={16} className="animate-spin" />}
          <span>{confirmLabel}</span>
        </button>
      </div>
    </Modal>
  )
}
