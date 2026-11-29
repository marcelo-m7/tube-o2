export const videoSubmissionKeys = {
  all: ['video-submissions'] as const,
  lists: () => [...videoSubmissionKeys.all, 'list'] as const,
  list: (ids: string[]) => [...videoSubmissionKeys.lists(), ids.join(',')] as const,
  recentLists: () => [...videoSubmissionKeys.all, 'recent'] as const,
  recent: (limit: number) => [...videoSubmissionKeys.recentLists(), limit] as const,
  details: () => [...videoSubmissionKeys.all, 'detail'] as const,
  detail: (id: string) => [...videoSubmissionKeys.details(), id] as const,
};
