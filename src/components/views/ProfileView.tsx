import { useState, type FormEvent } from 'react';
import { Loader2, Plus, Save, X } from 'lucide-react';
import { apiRequest, ApiRequestError } from '../../lib/api';
import type { UserProfile } from '../../types';

interface ProfileViewProps {
  token: string;
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function ProfileView({
  token,
  user,
  onUserUpdated,
  onNotify,
}: ProfileViewProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [headline, setHeadline] = useState(user.headline);
  const [targetRole, setTargetRole] = useState(user.targetRole);
  const [experienceYears, setExperienceYears] = useState(user.experienceYears);
  const [education, setEducation] = useState(user.education);
  const [bio, setBio] = useState(user.bio);
  const [skills, setSkills] = useState<string[]>(user.skills);
  const [newSkill, setNewSkill] = useState('');
  const [saving, setSaving] = useState(false);

  function addSkill() {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (!skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills((prev) => [...prev, trimmed]);
    }
    setNewSkill('');
  }

  function removeSkill(skillToRemove: string) {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      onNotify('error', 'Full name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/profile', {
        method: 'PUT',
        token,
        body: {
          fullName: fullName.trim(),
          headline: headline.trim(),
          targetRole: targetRole.trim() || 'Full-Stack Java Developer',
          experienceYears: Number(experienceYears) || 0,
          education: education.trim(),
          bio: bio.trim(),
          skills,
        },
      });
      onUserUpdated(res.user);
      onNotify('success', 'Candidate profile saved.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiRequestError ? err.message : 'Failed to update profile.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Candidate Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your target engineering role, skills inventory, and background used across
          resume audits, mock interviews, and career roadmaps.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prof-name"
              className="block text-xs font-medium text-slate-700"
            >
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div>
            <label
              htmlFor="prof-email"
              className="block text-xs font-medium text-slate-700"
            >
              Email Address
            </label>
            <input
              id="prof-email"
              type="email"
              value={user.email}
              disabled
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prof-target-role"
              className="block text-xs font-medium text-slate-700"
            >
              Target Role
            </label>
            <input
              id="prof-target-role"
              type="text"
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div>
            <label
              htmlFor="prof-exp"
              className="block text-xs font-medium text-slate-700"
            >
              Years of Experience
            </label>
            <input
              id="prof-exp"
              type="number"
              min={0}
              max={50}
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="prof-headline"
            className="block text-xs font-medium text-slate-700"
          >
            Professional Headline
          </label>
          <input
            id="prof-headline"
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Computer Science Graduate specializing in Java & Microservices"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        <div>
          <label
            htmlFor="prof-education"
            className="block text-xs font-medium text-slate-700"
          >
            Education
          </label>
          <input
            id="prof-education"
            type="text"
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            placeholder="e.g. B.Tech in Computer Science & Engineering"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700">Skills Inventory</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  className="text-slate-400 hover:text-red-600"
                  aria-label={`Remove ${skill}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder="Add skill (e.g. Docker, Spring Security, Kafka)"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={addSkill}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Skill
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-700">
            Summary / Notes
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Brief background on projects, internships, or placement focus..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
