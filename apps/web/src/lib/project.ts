import { getProject, ProManError } from "@proman/core";
import { notFound } from "next/navigation";
import { cache } from "react";

/** Loads a project or renders the 404 page. Cached per request. */
export const loadProject = cache(async (id: string) => {
  try {
    return await getProject(id);
  } catch (e) {
    if (e instanceof ProManError && e.code === "not_found") notFound();
    throw e;
  }
});
