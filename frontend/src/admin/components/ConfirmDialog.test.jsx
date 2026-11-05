import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ConfirmDialog from './ConfirmDialog'

describe('ConfirmDialog', () => {
  it('renders the destructive confirmation with English copy', () => {
    render(
      <ConfirmDialog
        open
        onClose={() => {}}
        onConfirm={() => {}}
        title="Delete product"
        message="Are you sure you want to delete this product?"
        confirmLabel="Delete"
      />
    )
    expect(screen.getByText('Delete product')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('returns "nothing" when closed', () => {
    const { container } = render(
      <ConfirmDialog open={false} onClose={() => {}} onConfirm={() => {}} title="t" message="m" />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('calls onConfirm when the confirm button is clicked', () => {
    const onConfirm = vi.fn()
    render(
      <ConfirmDialog open onClose={() => {}} onConfirm={onConfirm} title="t" message="m" confirmLabel="OK" />
    )
    fireEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('disables all actions while loading', () => {
    render(
      <ConfirmDialog open onClose={() => {}} onConfirm={() => {}} title="t" message="m" confirmLabel="Delete" loading />
    )
    expect(screen.getByRole('button', { name: /Delete/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  })
})
