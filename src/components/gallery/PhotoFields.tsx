"use client";
import { Field, Input, Select } from "@/components/ui/Field";
import { CATEGORIES } from "@/lib/constants";
import { toBn } from "@/lib/format";
import type { Errors, PhotoInput } from "@/lib/validators";

export const blankPhoto: Required<PhotoInput> = { caption: "", credit: "", category: CATEGORIES[0] };

/** The words that go with a photo: caption, category and credit. Used for a new photo and for editing one. */
export function PhotoFields({ value, errors, onChange }: { value: Required<PhotoInput>; errors: Errors<keyof PhotoInput>; onChange: (v: Required<PhotoInput>) => void }) {
  return (
    <div className="grid gap-4">
      <Field label="ক্যাপশন" error={errors.caption} hint={`${toBn(value.caption.length)}/${toBn(200)}`}>
        <Input maxLength={200} value={value.caption} onChange={(e) => onChange({ ...value, caption: e.target.value })} placeholder="ছবিটি কোথায়, কবে বা কীসের" invalid={!!errors.caption} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="বিভাগ" error={errors.category} required>
          <Select value={value.category} onChange={(e) => onChange({ ...value, category: e.target.value })} invalid={!!errors.category}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="ছবি তুলেছেন" error={errors.credit} hint="অন্য কেউ তুললে তাঁর নাম।">
          <Input maxLength={80} value={value.credit} onChange={(e) => onChange({ ...value, credit: e.target.value })} invalid={!!errors.credit} />
        </Field>
      </div>
    </div>
  );
}
