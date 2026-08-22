"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function CitiesPage() {
  return <ResourceManager config={RESOURCES.cities} />;
}
