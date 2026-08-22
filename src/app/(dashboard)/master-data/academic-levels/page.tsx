"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function AcademicLevelsPage() {
  return <ResourceManager config={RESOURCES["academic-levels"]} />;
}
