"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function UniversitiesPage() {
  return <ResourceManager config={RESOURCES.universities} />;
}
