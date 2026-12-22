import { Badge } from '@/components/ui/badge'
import { getStatusColor, getStageLabel } from '@/lib/utils'

export function ApplicationStatusBadge({ status }: { status: string }) {
    return (
        <Badge variant="outline" className={`${getStatusColor(status)} whitespace-nowrap`}>
            {getStageLabel(status)}
        </Badge>
    )
}
