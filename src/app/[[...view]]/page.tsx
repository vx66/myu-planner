import { pageUser } from "@/lib/auth";
import Workspace from "@/components/workspace";
import { modules } from "@/lib/modules";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ view?: string[] }>;
}) {
  await pageUser();
  const view = (await params).view?.join("/") || "home";
  if (
    !Object.hasOwn(modules, view) &&
    ![
      "home",
      "today",
      "calendar",
      "stats",
      "notifications",
      "profile",
      "settings",
      "trash",
    ].includes(view)
  )
    notFound();
  return <Workspace view={view} />;
}
