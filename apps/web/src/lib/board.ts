import type { SliceRow } from "@proman/core";
import type { BoardSlice } from "@/components/board";

export const toBoardSlice = (s: SliceRow): BoardSlice => ({
  key: s.key,
  title: s.title,
  status: s.status,
  priority: s.priority,
  due: s.due,
  acTotal: s.acTotal,
  acDone: s.acDone,
  featureSlug: s.featureSlug,
  featureTitle: s.featureTitle,
  projectId: s.projectId,
  projectPrefix: s.projectPrefix,
  review: s.review,
});
