"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function MoodConflictsPage() {
  return <ResourceManager config={RESOURCES["mood-conflicts"]} />;
}
