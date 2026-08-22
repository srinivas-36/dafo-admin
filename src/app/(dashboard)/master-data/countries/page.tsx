"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function CountriesPage() {
  return <ResourceManager config={RESOURCES.countries} />;
}
