import { Eye } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

function AdminDetailLink({ to, name }) {
  return (
    <Button
      asChild
      size="icon"
      variant="outline"
      className="rounded-lg border-primary/15 bg-primary/5 text-primary shadow-none hover:bg-primary/10 hover:text-primary"
    >
      <Link to={to} title="Xem chi tiết" aria-label={`Xem chi tiết ${name}`}>
        <Eye aria-hidden="true" className="size-[18px]" />
      </Link>
    </Button>
  )
}
export default AdminDetailLink
