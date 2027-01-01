import { Button } from '@/components/ui/button';
import type { Page } from '@/lib/api/page';

export function Pager({ page, onPageChange }: { page: Page<unknown>; onPageChange: (page: number) => void }) {
  const lastPage = Math.max(1, Math.ceil(page.total / page.pageSize));
  return (
    <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>
        {page.total} in total, page {page.page} of {lastPage}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page.page <= 1} onClick={() => onPageChange(page.page - 1)}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page.page >= lastPage} onClick={() => onPageChange(page.page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
