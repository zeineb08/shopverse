import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Pagination from './Pagination'

describe('Pagination', () => {
  it('renders nothing when there is a single page', () => {
    const { container } = render(
      <Pagination page={1} totalPages={1} onPageChange={() => {}} />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('shows current page and disables navigation at boundaries', () => {
    const onPageChange = vi.fn()
    render(<Pagination page={1} totalPages={3} onPageChange={onPageChange} />)

    expect(screen.getByText(/Page/)).toHaveTextContent('Page 1 of 3')
    const buttons = screen.getAllByRole('button')
    expect(buttons[0]).toBeDisabled() // previous
    expect(buttons[1]).toBeEnabled() // next
    fireEvent.click(buttons[1])
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it('disables "next" on the last page', () => {
    render(<Pagination page={3} totalPages={3} onPageChange={() => {}} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons[0]).toBeEnabled()
    expect(buttons[1]).toBeDisabled()
  })
})
