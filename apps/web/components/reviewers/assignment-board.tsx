'use client';

import { AsyncBoundary } from '@/components/query/async-boundary';
import { AssignAutomaticallyForm } from '@/components/reviewers/assign-automatically-form';
import { AssignReviewerForm } from '@/components/reviewers/assign-reviewer-form';
import { Card, CardContent } from '@/components/ui/card';
import { Figure, Figures } from '@/components/ui/figures';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useReviewDashboard } from '@/hooks/use-review-assignments';

export function AssignmentBoard({
  conferenceId,
  initialAbstractId = '',
}: {
  conferenceId: string;
  initialAbstractId?: string;
}) {
  const dashboardQuery = useReviewDashboard(conferenceId);

  return (
    <div className="max-w-3xl space-y-6">
      <AsyncBoundary query={dashboardQuery} loading={<Skeleton className="h-24 rounded-xl" />}>
        {({ assigned, completed, overdue }) => (
          <Figures className="grid-cols-3">
            <Figure label="Assigned" value={assigned} />
            <Figure label="Completed" value={completed} />
            <Figure label="Overdue" value={overdue} isUrgent={overdue > 0} />
          </Figures>
        )}
      </AsyncBoundary>

      <Tabs defaultValue="one" className="gap-4">
        <TabsList>
          <TabsTrigger value="one" className="px-3">
            Assign one
          </TabsTrigger>
          <TabsTrigger value="automatic" className="px-3">
            Assign automatically
          </TabsTrigger>
        </TabsList>
        <Card>
          <CardContent>
            <TabsContent value="one">
              <AssignReviewerForm conferenceId={conferenceId} initialAbstractId={initialAbstractId} />
            </TabsContent>
            <TabsContent value="automatic">
              <AssignAutomaticallyForm conferenceId={conferenceId} />
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </div>
  );
}
