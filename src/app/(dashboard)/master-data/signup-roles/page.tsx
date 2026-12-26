"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function SignupRolesPage() {
  return <ResourceManager config={RESOURCES["signup-roles"]} />;
}
