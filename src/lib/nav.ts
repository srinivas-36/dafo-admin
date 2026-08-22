import type { ComponentType, SVGProps } from "react";
import {
  IconBuilding,
  IconGlobe,
  IconGraduation,
  IconLanguage,
  IconTag,
} from "@/components/ui/Icons";

export type NavItem = {
  label: string;
  href: string;
  description?: string;
  icon?: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;
};

export type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

export const MASTER_DATA_NAV: NavGroup = {
  id: "master-data",
  label: "Master Data",
  items: [
    {
      label: "Countries",
      href: "/master-data/countries",
      description: "ISO country codes used across the platform",
      icon: IconGlobe,
    },
    {
      label: "States",
      href: "/master-data/states",
      description: "States and regions belonging to a country",
      icon: IconGlobe,
    },
    {
      label: "Cities",
      href: "/master-data/cities",
      description: "Cities belonging to a state",
      icon: IconGlobe,
    },
    {
      label: "Universities",
      href: "/master-data/universities",
      description: "Institutions students can belong to",
      icon: IconBuilding,
    },
    {
      label: "Academic Levels",
      href: "/master-data/academic-levels",
      description: "Degree levels such as Bachelor, Master, PhD",
      icon: IconGraduation,
    },
    {
      label: "Languages",
      href: "/master-data/languages",
      description: "Languages available for profiles and content",
      icon: IconLanguage,
    },
    {
      label: "Topics",
      href: "/master-data/topics",
      description: "Interest and conversation topics",
      icon: IconTag,
    },
  ],
};

export const SIDEBAR_GROUPS: NavGroup[] = [MASTER_DATA_NAV];
