export interface User {
  id: string;
  email: string;
  email_verified: boolean;
  email_verified_at: string | null;
  is_staff: boolean;
  date_joined: string;
  display_name: string | null;
  onboarding_step: number | null;
  university_id: string | null;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Country {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
}

export interface Language {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
}

export interface AcademicLevel {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
  is_active: boolean;
}

export interface Topic {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
  is_active: boolean;
}

export interface University {
  id: string;
  name: string;
  alias: string;
  city: string;
  state_abbreviation: string;
  zip_code: string;
  web_addr: string;
  country: string | null;
  country_name: string | null;
  details: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmailDomain {
  id: string;
  university: string;
  university_name: string;
  domain: string;
  is_active: boolean;
}

export interface Course {
  id: string;
  university: string;
  university_name: string;
  name: string;
  academic_level: string | null;
  academic_level_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type CatalogRecord =
  | Country
  | Language
  | AcademicLevel
  | Topic
  | University
  | EmailDomain
  | Course;
