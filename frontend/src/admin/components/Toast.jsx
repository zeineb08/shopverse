import { createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle, AlertCircle, Info } from 'lucide-react'

const ToastContext = createContext(() => {})

const VARIANTS = {
  success: { icon: CheckCircle, classes: 'bg-green-50 border-green-200 text-green-700' },
  error: { icon: AlertCircle, classes: 'bg-red-50 border-red-200 text-red-700' },
  info: { icon: Info, classes: 'bg-primary-50 border-primary-200 text-primary-700' },
}

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)

  const show = useCallback((type, message) => {
    setToast({ type, message })
    window.setTimeout(() => setToast(null), 4000)
  }, [])

  const Icon = toast ? VARIANTS[toast.type]?.icon || Info : null

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[60] animate-fade-in-up" role="status">
          <div className={`flex items-center space-x-2.5 px-4 py-3.5 rounded-xl border shadow-lg ${VARIANTS[toast.type]?.classes || VARIANTS.info.classes}`}>
            {Icon && <Icon size={18} className="flex-shrink-0" />}
            <p className="text-sm font-medium">{toast.message}</p>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
