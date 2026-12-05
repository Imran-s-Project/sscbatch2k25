"use client";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { DISTRICTS, GROUPS, VISIBILITY } from "@/lib/constants";
import { toBn } from "@/lib/format";
import type { Profile, Visibility } from "@/lib/types";
import type { Errors, ProfileWrite } from "@/lib/validators";

/** The profile as it is typed into a form: every value is text until `validateProfile` turns it into the real thing. */
export type ProfileForm = {
  name: string;
  roll: string;
  school: string;
  district: string;
  group: string;
  passingYear: string;
  bio: string;
  college: string;
  facebook: string;
  visibility: Visibility;
};

/** New accounts start with "members only": the batch is young, and nobody should be public by accident. */
export const emptyProfileForm: ProfileForm = { name: "", roll: "", school: "", district: "", group: "", passingYear: "2025", bio: "", college: "", facebook: "", visibility: "members" };

export const formFromProfile = (p: Partial<Profile> | null | undefined): ProfileForm => ({
  name: p?.name ?? "",
  roll: p?.roll ?? "",
  school: p?.school ?? "",
  district: p?.district ?? "",
  group: p?.group ?? "",
  passingYear: p?.passingYear ? String(p.passingYear) : "2025",
  bio: p?.bio ?? "",
  college: p?.college ?? "",
  facebook: p?.facebook ?? "",
  visibility: p?.visibility ?? "members",
});

type Change = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => void;
type Props = { form: ProfileForm; errors: Errors<keyof ProfileWrite>; onChange: Change; disabled?: boolean };

/** Name, roll, group, school, district: what registration asks. With `extra`, also the optional college, Facebook and bio. */
export function ProfileFields({ form, errors, onChange, disabled, extra = false }: Props & { extra?: boolean }) {
  const bind = (k: keyof ProfileForm) => ({ value: form[k], onChange: (e: { target: { value: string } }) => onChange(k, e.target.value as never), invalid: !!errors[k as keyof ProfileWrite], disabled });
  return (
    <div className="grid gap-4">
      <Field label="পুরো নাম" error={errors.name} required>
        <Input autoComplete="name" maxLength={80} {...bind("name")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="রোল নম্বর" error={errors.roll} hint="জানা না থাকলে ফাঁকা রাখুন। বাংলা বা ইংরেজি, দুই অঙ্কেই লেখা যায়।">
          <Input inputMode="numeric" maxLength={8} {...bind("roll")} />
        </Field>
        <Field label="পাসের সাল" error={errors.passingYear} required>
          <Input inputMode="numeric" maxLength={4} {...bind("passingYear")} />
        </Field>
      </div>
      <Field label="বিভাগ" error={errors.group} as="div" required>
        <div className="grid gap-2 sm:grid-cols-3">
          {GROUPS.map((g) => (
            <label key={g} className="choice items-center">
              <input type="radio" name="group" value={g} checked={form.group === g} disabled={disabled} onChange={() => onChange("group", g)} className="size-4 accent-brand" />
              <span className="font-semibold">{g}</span>
            </label>
          ))}
        </div>
      </Field>
      <Field label="বিদ্যালয়ের নাম" error={errors.school} required>
        <Input maxLength={120} {...bind("school")} />
      </Field>
      <Field label="জেলা" error={errors.district} required>
        <Select {...bind("district")}>
          <option value="">জেলা বাছাই করুন</option>
          {DISTRICTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Select>
      </Field>
      {extra && (
        <>
          <Field label="বর্তমান প্রতিষ্ঠান" error={errors.college} hint="কলেজ বা যেখানে এখন পড়ছেন।">
            <Input maxLength={120} {...bind("college")} />
          </Field>
          <Field label="ফেসবুক" error={errors.facebook} hint="প্রোফাইল লিংক বা ইউজারনেম, যেমন rahim.uddin">
            <Input inputMode="url" autoCapitalize="none" maxLength={200} {...bind("facebook")} />
          </Field>
          <Field label="নিজের কথা" error={errors.bio} hint={`${toBn(form.bio.length)}/${toBn(500)}`}>
            <Textarea rows={4} maxLength={500} {...bind("bio")} />
          </Field>
        </>
      )}
    </div>
  );
}

/** Who may see the profile. Three plain choices, each saying exactly what it means. */
export function VisibilityField({ value, onChange, disabled }: { value: Visibility; onChange: (v: Visibility) => void; disabled?: boolean }) {
  return (
    <Field label="আপনার প্রোফাইল কারা দেখতে পাবে?" as="div">
      <div className="grid gap-2">
        {VISIBILITY.map((v) => (
          <label key={v.value} className="choice">
            <input type="radio" name="visibility" value={v.value} checked={value === v.value} disabled={disabled} onChange={() => onChange(v.value)} className="mt-1.5 size-4 accent-brand" />
            <span>
              <span className="block font-semibold">{v.label}</span>
              <span className="block text-sm text-muted">{v.hint}</span>
            </span>
          </label>
        ))}
      </div>
      <span className="field-hint">অ্যাডমিন যাচাই না করা পর্যন্ত প্রোফাইল কারও কাছে দেখা যায় না। পরে যেকোনো সময় বদলাতে পারবেন।</span>
    </Field>
  );
}
