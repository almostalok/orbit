import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../api/client';

interface AddStudentModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (studentId: string) => void;
}

export function AddStudentModal({ open, onClose, onCreated }: AddStudentModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncLive, setSyncLive] = useState(true);

  const [rollNumber, setRollNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [batchYear, setBatchYear] = useState('2027');
  const [semester, setSemester] = useState('5');
  const [track, setTrack] = useState('Full Stack');
  const [cgpa, setCgpa] = useState('8.5');
  const [avgTestScore, setAvgTestScore] = useState('82');
  const [githubUsername, setGithubUsername] = useState('');
  const [leetcodeUsername, setLeetcodeUsername] = useState('');
  const [codeforcesHandle, setCodeforcesHandle] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [instagramFollowers, setInstagramFollowers] = useState('0');
  const [linkedinFollowers, setLinkedinFollowers] = useState('0');
  const [extracurricularPoints, setExtracurricularPoints] = useState('25');

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!rollNumber.trim() || !fullName.trim()) {
      setError('Roll number and full name are required.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createStudent({
        rollNumber: rollNumber.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        department,
        batchYear: Number(batchYear),
        semester: Number(semester),
        track,
        cgpa: Number(cgpa) || 0,
        sgpaLatest: Number(cgpa) || 0,
        avgTestScore: Number(avgTestScore) || 0,
        coreCsScore: Number(avgTestScore) || 0,
        aptitudeScore: Number(avgTestScore) || 0,
        githubUsername: githubUsername.trim(),
        leetcodeUsername: leetcodeUsername.trim(),
        codeforcesHandle: codeforcesHandle.trim(),
        instagramHandle: instagramHandle.trim(),
        instagramFollowers: Number(instagramFollowers) || 0,
        linkedinFollowers: Number(linkedinFollowers) || 0,
        extracurricularPoints: Number(extracurricularPoints) || 0,
      });

      const id = created.student.id;
      if (
        syncLive &&
        (githubUsername.trim() || leetcodeUsername.trim() || codeforcesHandle.trim())
      ) {
        await api.syncStudent(id, true);
      }
      onCreated(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-student-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="add-student-title" className="section-heading" style={{ margin: 0 }}>
              Register Student Profile
            </h2>
            <p className="student-meta" style={{ margin: '0.2rem 0 0' }}>
              Enter academic records, coding handles, extracurricular points, and social reach.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-compact"
            onClick={onClose}
            aria-label="Close register student dialog"
          >
            Close
          </button>
        </div>

        {error && (
          <div className="alert-inline alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div className="form-grid-2">
            <div className="field-group">
              <label className="field-label" htmlFor="stu-roll">
                Roll Number *
              </label>
              <input
                id="stu-roll"
                className="field-input"
                placeholder="e.g. CS24B108"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-name">
                Full Name *
              </label>
              <input
                id="stu-name"
                className="field-input"
                placeholder="Your Student Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-email">
                College Email
              </label>
              <input
                id="stu-email"
                type="email"
                className="field-input"
                placeholder="email@campus.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-dept">
                Department
              </label>
              <select
                id="stu-dept"
                className="field-select"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              >
                <option value="CSE">CSE</option>
                <option value="AI & DS">AI &amp; DS</option>
                <option value="IT">IT</option>
                <option value="ECE">ECE</option>
                <option value="Mechanical">Mechanical</option>
                <option value="Design">Design</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-batch">
                Batch Year
              </label>
              <input
                id="stu-batch"
                type="number"
                className="field-input"
                value={batchYear}
                onChange={(e) => setBatchYear(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-track">
                Primary Track
              </label>
              <select
                id="stu-track"
                className="field-select"
                value={track}
                onChange={(e) => setTrack(e.target.value)}
              >
                <option value="Full Stack">Full Stack</option>
                <option value="Systems">Systems</option>
                <option value="ML / Research">ML / Research</option>
                <option value="Competitive">Competitive</option>
                <option value="Product">Product</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-cgpa">
                CGPA (0 - 10)
              </label>
              <input
                id="stu-cgpa"
                type="number"
                step="0.01"
                min="0"
                max="10"
                className="field-input"
                value={cgpa}
                onChange={(e) => setCgpa(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-test">
                Avg Test Score (%)
              </label>
              <input
                id="stu-test"
                type="number"
                min="0"
                max="100"
                className="field-input"
                value={avgTestScore}
                onChange={(e) => setAvgTestScore(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-gh">
                GitHub Username (optional live sync)
              </label>
              <input
                id="stu-gh"
                className="field-input"
                placeholder="e.g. octocat"
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-lc">
                LeetCode Username
              </label>
              <input
                id="stu-lc"
                className="field-input"
                placeholder="LeetCode handle"
                value={leetcodeUsername}
                onChange={(e) => setLeetcodeUsername(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-cf">
                Codeforces Handle
              </label>
              <input
                id="stu-cf"
                className="field-input"
                placeholder="Codeforces handle"
                value={codeforcesHandle}
                onChange={(e) => setCodeforcesHandle(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-ec">
                Extracurricular Points
              </label>
              <input
                id="stu-ec"
                type="number"
                min="0"
                className="field-input"
                value={extracurricularPoints}
                onChange={(e) => setExtracurricularPoints(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-ig">
                Instagram Handle
              </label>
              <input
                id="stu-ig"
                className="field-input"
                placeholder="instagram handle"
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-ig-followers">
                Instagram Followers
              </label>
              <input
                id="stu-ig-followers"
                type="number"
                min="0"
                className="field-input"
                value={instagramFollowers}
                onChange={(e) => setInstagramFollowers(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-li-followers">
                LinkedIn Followers
              </label>
              <input
                id="stu-li-followers"
                type="number"
                min="0"
                className="field-input"
                value={linkedinFollowers}
                onChange={(e) => setLinkedinFollowers(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="stu-sem">
                Current Semester
              </label>
              <input
                id="stu-sem"
                type="number"
                min="1"
                max="10"
                className="field-input"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
              />
            </div>
          </div>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={syncLive}
              onChange={(e) => setSyncLive(e.target.checked)}
            />
            <span>Fetch live public GitHub, LeetCode &amp; Codeforces stats immediately after saving</span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving & Syncing...' : 'Save Student Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
