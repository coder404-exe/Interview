
import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { dbService } from '../services/dbService';
import { storageService } from '../services/storageService';
import { backendService } from '../services/backendService';
import { resumeService } from '../services/resumeService';
import { jobService } from '../services/jobService';
import { getInitialAdaptiveState } from '../ml/interviewState';
import toast from 'react-hot-toast';


const ROLES = [
  'Software Engineer',
  'Product Manager',
  'Data Scientist',
  'HR Manager',
  'Marketing Manager',
  'Custom'
];

const DURATIONS = [5, 10, 15, 20];

const OTHER_COMPANY = '__other__';


function SectionHeading({ number, children }) {

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 18
    }}>
      <div style={{
        width: 28,
        height: 28,
        borderRadius: '50%',
        background: 'var(--grad)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 13,
        fontWeight: 800,
        color: '#fff'
      }}>
        {number}
      </div>

      <h2 style={{
        fontSize: 17,
        fontWeight: 700
      }}>
        {children}
      </h2>
    </div>
  );
}


function safeSourceUrl(value) {

  try {

    const url = new URL(value);

    if (
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password
    ) {
      return url.href;
    }

  } catch {
    // Invalid source URL.
  }

  return null;
}


export default function InterviewSetupPage() {

  const { user } = useAuth();
  const navigate = useNavigate();

  const [interviewMode, setInterviewMode] =
    useState('company');

  const [companies, setCompanies] = useState([]);

  const [companiesLoading, setCompaniesLoading] =
    useState(true);

  const [companyError, setCompanyError] =
    useState('');

  const [company, setCompany] = useState('');

  const [customCompany, setCustomCompany] =
    useState('');

  const [search, setSearch] = useState('');

  const [location, setLocation] =
    useState('India');

  const [jobs, setJobs] = useState([]);

  const [searchingJobs, setSearchingJobs] =
    useState(false);

  const [searchCompleted, setSearchCompleted] =
    useState(false);

  const [jobError, setJobError] = useState('');

  const [jobResult, setJobResult] =
    useState(null);

  const [selectedJob, setSelectedJob] =
    useState(null);

  const [jobDescription, setJobDescription] =
    useState(null);

  const [loadingJD, setLoadingJD] =
    useState(false);

  const [role, setRole] = useState('');

  const [customRole, setCustomRole] =
    useState('');

  const [duration, setDuration] =
    useState(10);

  const [resume, setResume] = useState(null);

  const [jdText, setJdText] = useState('');

  const [consent, setConsent] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [extracting, setExtracting] =
    useState(false);

  const [loadingMessage, setLoadingMessage] =
    useState('');

  const requestVersion = useRef(0);

  const resumeInput = useRef(null);

  const startLock = useRef(false);


  const isCompanyMode =
    interviewMode === 'company';

  const effectiveCompany = isCompanyMode
    ? company === OTHER_COMPANY
      ? customCompany.trim()
      : company.trim()
    : '';

  const effectiveRole =
    selectedJob && jobDescription && isCompanyMode
      ? jobDescription.title
      : role === 'Custom'
        ? customRole.trim()
        : role;

  const busy =
    loading ||
    extracting ||
    searchingJobs ||
    loadingJD;

  const ready =
    Boolean(effectiveRole) &&
    (!isCompanyMode || Boolean(effectiveCompany)) &&
    (!selectedJob || Boolean(jobDescription)) &&
    consent &&
    !busy;


  // Load the company registry once.

  useEffect(() => {

    let active = true;

    async function loadCompanies() {

      try {

        const result =
          await jobService.getCompanies();

        if (active) {

          setCompanies(result.companies);

        }

      } catch (error) {

        if (active) {

          setCompanyError(error.message);

        }

      } finally {

        if (active) {

          setCompaniesLoading(false);

        }

      }

    }

    loadCompanies();

    return () => {

      active = false;

      requestVersion.current += 1;

    };

  }, []);


  // Invalidate outdated vacancy and JD requests.

  function resetVacancies() {

    requestVersion.current += 1;

    setJobs([]);
    setSelectedJob(null);
    setJobDescription(null);
    setJobResult(null);
    setJobError('');
    setSearchCompleted(false);
    setSearchingJobs(false);
    setLoadingJD(false);
    setJdText('');

  }


  function handleModeChange(mode) {

    if (mode === interviewMode) return;

    resetVacancies();

    setInterviewMode(mode);

    setCompany('');
    setCustomCompany('');
    setSearch('');
    setRole('');
    setCustomRole('');

  }


  function handleCompanyChange(value) {

    resetVacancies();

    setCompany(value);
    setCustomCompany('');
    setRole('');
    setCustomRole('');

  }


  // Search only when the user explicitly requests it.

  async function handleSearchJobs() {

    if (!effectiveCompany) {

      toast.error(
        'Please select or enter a company.'
      );

      return;

    }

    resetVacancies();

    const version = requestVersion.current;

    setSearchingJobs(true);

    try {

      const result = await jobService.searchJobs({

        company: effectiveCompany,

        search: search.trim(),

        location: location.trim() || 'India',

        country: 'in',

        limit: 50,

        offset: 0

      });

      if (version !== requestVersion.current) {
        return;
      }

      setJobs(result.jobs);
      setJobResult(result);
      setSearchCompleted(true);

      if (!result.jobs.length) {

        toast(
          'No matching listings returned. ' +
          'Try another search or enter a manual JD.'
        );

      } else {

        toast.success(
          `${result.jobs.length} vacancies retrieved`
        );

      }

    } catch (error) {

      if (version !== requestVersion.current) {
        return;
      }

      setJobError(error.message);
      setSearchCompleted(true);

      toast.error(error.message);

    } finally {

      if (version === requestVersion.current) {

        setSearchingJobs(false);

      }

    }

  }


  // Retrieve the selected vacancy description.

  async function handleJobSelect(jobId) {

    requestVersion.current += 1;

    const version = requestVersion.current;

    setSelectedJob(null);
    setJobDescription(null);
    setJdText('');
    setJobError('');
    setLoadingJD(false);

    if (!jobId) return;

    const job = jobs.find(
      item => String(item.id) === String(jobId)
    );

    if (!job) return;

    setSelectedJob(job);
    setLoadingJD(true);

    try {

      const result =
        await jobService.getJobDescription({

          company: effectiveCompany,

          jobId: String(job.id)

        });

      if (version !== requestVersion.current) {
        return;
      }

      setJobDescription(result);

      setRole('Custom');
      setCustomRole(result.title);

      toast.success(
        'Job description retrieved successfully'
      );

    } catch (error) {

      if (version !== requestVersion.current) {
        return;
      }

      setSelectedJob(null);
      setJobDescription(null);
      setJobError(error.message);

      toast.error(
        'Unable to retrieve JD. ' +
        'Please select another vacancy or enter it manually.'
      );

    } finally {

      if (version === requestVersion.current) {

        setLoadingJD(false);

      }

    }

  }


  function clearSelectedJob() {

    requestVersion.current += 1;

    setSelectedJob(null);
    setJobDescription(null);
    setLoadingJD(false);
    setJdText('');

  }


  // Resume extraction.

  async function handleFileChange(event) {

    const file = event.target.files?.[0];

    if (!file) return;

    setResume(null);
    setExtracting(true);

    try {

      const result =
        await resumeService.extractText(file);

      setResume(result);

      toast.success(
        'Resume extracted successfully'
      );

      if (result.truncated) {

        toast(
          'Resume text was shortened to the supported limit.'
        );

      }

    } catch (error) {

      toast.error(error.message);

      if (resumeInput.current) {

        resumeInput.current.value = '';

      }

    } finally {

      setExtracting(false);

    }

  }


  // Prepare interview and create the session.

  async function handleStart() {

    if (!user?.id) {

      toast.error('Please sign in first.');

      return;

    }

    if (!ready || startLock.current) return;

    startLock.current = true;

    setLoading(true);

    try {

      setLoadingMessage(
        isCompanyMode
          ? 'Researching company, vacancy and interview experiences...'
          : 'Preparing role-based personalized questions...'
      );

      const result =
        await backendService.prepareInterview({

          interviewMode,

          company: effectiveCompany,

          role: effectiveRole,

          jobId: selectedJob && jobDescription
            ? String(selectedJob.id)
            : '',

          resumeText: resume?.text || '',

          jdText: jobDescription
            ? ''
            : jdText.trim(),

          questionCount: Math.min(
            10,
            Math.max(
              3,
              Math.round(duration * 0.6)
            )
          ),

          consent

        });

      const finalRole =
        result.role || effectiveRole;

      const research = {

        interview_mode: interviewMode,

        company: result.company ?? effectiveCompany,

        role: finalRole,

        jdStatus: result.jd_status,

        selected_job:
          result.selected_job || null,

        jd_context:
          result.jd_context || '',

        retrieved_context:
          result.retrieved_context || '',

        candidate_profile:
          result.candidate_profile || null,

        profile_status:
          result.profile_status || 'unavailable',

        profile_extraction_time:
          result.profile_extraction_time ?? null,

        suggestedQuestions:
          result.questions.map(question => ({

            question: question.question,

            category: question.category,

            difficulty: question.difficulty,

            sourceReference:
              question.source_reference

          })),

        sources:
          (result.sources || []).map(source => ({

            title: source.title,

            url: source.url,

            sourceType: source.source_type,

            searchCategory: source.search_category

          })),

        research_warnings:
          result.research_warnings || [],

        tool_history:
          result.tool_history || [],

        executionTime:
          result.execution_time,

        resumeProvided:
          Boolean(resume),

        consentToAIProcessing:
          consent

      };


      setLoadingMessage(
        'Creating your interview session...'
      );

      const session = {

        id: crypto.randomUUID(),

        userId: user.id,

        role: finalRole,

        duration,

        questionCount: 0,

        questions: [],

        conversational: true,

        conversationHistory: [],

        adaptiveState: {

          ...getInitialAdaptiveState(),

          research

        },

        responses: [],

        speechMetrics: [],

        emotionFrames: [],

        status: 'active',

        createdAt: new Date().toISOString()

      };

      try {

        await dbService.saveSession(session);

      } catch {

        storageService.saveSession(session);

      }

      if (research.research_warnings.length) {

        toast(
          'Interview prepared with limited external research.'
        );

      }

      toast.success(
        'Personalized interview prepared!'
      );

      navigate(`/interview/${session.id}`);

    } catch (error) {

      toast.error(
        'Failed to prepare interview: ' +
        error.message
      );

    } finally {

      setLoading(false);
      setLoadingMessage('');

      startLock.current = false;

    }

  }


  const sourceUrl = safeSourceUrl(
    jobDescription?.source_url
  );

  const sectionStyle = {
    marginBottom: 36
  };

  const mutedStyle = {
    fontSize: 12,
    color: 'var(--text-3)',
    lineHeight: 1.7
  };

  const inputStyle = {
    width: '100%',
    marginTop: 8,
    marginBottom: 12
  };


  return (

    <div className="page" style={{
      minHeight: '100vh',
      background: 'transparent'
    }}>

      <div style={{
        position: 'fixed',
        inset: 0,
        backgroundImage:
          'linear-gradient(rgba(24,144,255,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(24,144,255,0.04) 1px,transparent 1px)',
        backgroundSize: '50px 50px',
        pointerEvents: 'none',
        zIndex: 0
      }}/>

      <nav className="navbar" style={{
        position: 'relative',
        zIndex: 10
      }}>

        <Link to="/" className="navbar-brand">

          <span className="navbar-brand-icon">
            AI
          </span>

          InterviewAI

        </Link>

        <Link
          to="/dashboard"
          className="btn btn-ghost btn-sm"
        >
          Back to Dashboard
        </Link>

      </nav>


      <main style={{
        maxWidth: 850,
        margin: '0 auto',
        padding: '40px 20px 80px',
        position: 'relative',
        zIndex: 1
      }}>

        <header style={{ marginBottom: 36 }}>

          <h1 style={{
            fontSize: 32,
            fontWeight: 800,
            marginBottom: 10
          }}>
            Configure Your Interview
          </h1>

          <p style={{
            color: 'var(--text-2)',
            lineHeight: 1.7
          }}>
            Prepare for real opportunities with
            company research, resume personalization
            and adaptive AI questioning.
          </p>

        </header>


        {/* 1. Interview mode */}

        <section
          className="fade-up"
          style={sectionStyle}
        >

          <SectionHeading number={1}>
            Choose Interview Mode
          </SectionHeading>

          <div style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 14
          }}>

            {[
              {
                id: 'company',
                title: 'Company-Specific Interview',
                description:
                  'Search vacancies and prepare using company research and job requirements.'
              },
              {
                id: 'general',
                title: 'General Interview',
                description:
                  'Practice using your target role, resume, skills and projects without a company.'
              }
            ].map(mode => (

              <button
                key={mode.id}
                type="button"
                disabled={loading || extracting}
                onClick={() =>
                  handleModeChange(mode.id)
                }
                aria-pressed={
                  interviewMode === mode.id
                }
                className="glass-flat"
                style={{
                  padding: 20,
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: 'inherit',
                  border:
                    interviewMode === mode.id
                      ? '2px solid #1890ff'
                      : '1px solid var(--border)',
                  borderRadius: 'var(--r-lg)'
                }}
              >

                <h3 style={{
                  fontSize: 16,
                  marginBottom: 10
                }}>
                  {mode.title}
                </h3>

                <p style={mutedStyle}>
                  {mode.description}
                </p>

              </button>

            ))}

          </div>

        </section>


        {/* 2. Company and vacancy discovery */}

        {isCompanyMode && (

          <section
            className="fade-up"
            style={sectionStyle}
          >

            <SectionHeading number={2}>
              Company and Job Vacancy
            </SectionHeading>

            <label htmlFor="company-select">
              Target Company
            </label>

            <select
              id="company-select"
              className="form-input"
              value={company}
              disabled={loading || companiesLoading}
              onChange={event =>
                handleCompanyChange(event.target.value)
              }
              style={inputStyle}
            >

              <option value="">
                {companiesLoading
                  ? 'Loading companies...'
                  : 'Select a company'}
              </option>

              {companies.map(item => (

                <option
                  key={item.name}
                  value={item.name}
                >
                  {item.name}
                </option>

              ))}

             

            </select>

            {companyError && (

              <p style={{
                ...mutedStyle,
                color: '#f59e0b'
              }}>
                Company registry unavailable.
                Please refresh the page and try again.
              </p>

            )}

            {company === OTHER_COMPANY && (

              <input
                className="form-input"
                aria-label="Custom company"
                placeholder="Enter company name"
                maxLength={100}
                value={customCompany}
                disabled={loading}
                onChange={event => {

                  resetVacancies();

                  setCustomCompany(
                    event.target.value
                  );

                }}
                style={inputStyle}
              />

            )}

            <div className="glass-flat" style={{
              padding: 20,
              marginTop: 12
            }}>

              <h3 style={{
                fontSize: 15,
                marginBottom: 12
              }}>
                Discover Job Vacancies
              </h3>

              <label htmlFor="job-search">
                Job title or keyword (optional)
              </label>

              <input
                id="job-search"
                className="form-input"
                placeholder="Software Engineer, Python, Data Analyst..."
                maxLength={150}
                value={search}
                disabled={loading}
                onChange={event => {

                  resetVacancies();

                  setSearch(event.target.value);

                }}
                style={inputStyle}
              />

              <label htmlFor="job-location">
                Location
              </label>

              <input
                id="job-location"
                className="form-input"
                placeholder="India"
                maxLength={100}
                value={location}
                disabled={loading}
                onChange={event => {

                  resetVacancies();

                  setLocation(event.target.value);

                }}
                style={inputStyle}
              />

              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  !effectiveCompany ||
                  loading ||
                  searchingJobs ||
                  loadingJD
                }
                onClick={handleSearchJobs}
                style={{ width: '100%' }}
              >

                {searchingJobs
                  ? 'Searching vacancies...'
                  : 'Search Available Vacancies'}

              </button>

              <p style={{
                ...mutedStyle,
                marginTop: 12
              }}>
                Results are retrieved from supported
                company job boards or recruitment
                aggregators. Listings may change
                or expire.
              </p>

              {jobError && (

                <p role="alert" style={{
                  color: '#f59e0b',
                  marginTop: 14,
                  fontSize: 13
                }}>
                  {jobError}
                </p>

              )}

              {searchCompleted &&
                !jobError &&
                jobs.length === 0 && (

                  <p style={{
                    ...mutedStyle,
                    marginTop: 14
                  }}>
                    No matching vacancies returned.
                    Change your search or continue
                    using a target role and manual JD.
                  </p>

              )}

              {jobs.length > 0 && (

                <div style={{ marginTop: 20 }}>

                  <p style={{
                    fontSize: 13,
                    color: '#10b981',
                    marginBottom: 10
                  }}>
                    {jobs.length} listings returned
                    {' | '}
                    Source: {jobResult?.provider}
                    {jobResult?.cache_hit
                      ? ' | Cached results'
                      : ''}
                  </p>

                  <label htmlFor="vacancy-select">
                    Select a vacancy
                  </label>

                  <select
                    id="vacancy-select"
                    className="form-input"
                    value={selectedJob?.id || ''}
                    disabled={loading || searchingJobs}
                    onChange={event =>
                      handleJobSelect(event.target.value)
                    }
                    style={inputStyle}
                  >

                    <option value="">
                      Select a vacancy or continue manually
                    </option>

                    {jobs.map(job => (

                      <option
                        key={job.id}
                        value={job.id}
                      >
                        {job.title}
                        {job.location
                          ? ` - ${job.location}`
                          : ''}
                      </option>

                    ))}

                  </select>

                  {jobResult?.matching_jobs >
                    jobs.length && (

                      <p style={mutedStyle}>
                        Showing the first {jobs.length}
                        {' '}matching listings.
                        Refine your search to narrow results.
                      </p>

                  )}

                </div>

              )}

              {loadingJD && (

                <p role="status" style={{
                  marginTop: 14,
                  color: 'var(--text-2)'
                }}>
                  Retrieving job description...
                </p>

              )}

              {jobDescription && (

                <div style={{
                  marginTop: 18,
                  padding: 18,
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--r-lg)'
                }}>

                  <h3 style={{
                    fontSize: 17,
                    marginBottom: 8
                  }}>
                    {jobDescription.title}
                  </h3>

                  <p style={mutedStyle}>
                    {jobDescription.company}
                    {' | '}
                    {jobDescription.location}
                  </p>

                  <p style={{
                    fontSize: 13,
                    color: '#10b981',
                    marginTop: 8
                  }}>

                    {jobDescription.jd_status ===
                      'retrieved_from_job_board'
                      ? 'JD retrieved from company job board'
                      : 'JD retrieved from recruitment aggregator'}

                  </p>

                  {sourceUrl && (

                    <a
                      href={sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        color: '#1890ff',
                        fontSize: 13,
                        display: 'inline-block',
                        marginTop: 10
                      }}
                    >
                      View Original Job Listing
                    </a>

                  )}

                  <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 10,
                    marginTop: 16
                  }}>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={loading}
                      onClick={() => {

                        const description =
                          jobDescription.description;

                        clearSelectedJob();

                        setJdText(
                          description.slice(0, 20000)
                        );

                      }}
                    >
                      Edit as Manual JD
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={loading}
                      onClick={clearSelectedJob}
                    >
                      Remove Vacancy
                    </button>

                  </div>

                </div>

              )}

            </div>

          </section>

        )}


        {/* Target role */}

        <section
          className="fade-up"
          style={sectionStyle}
        >

          <SectionHeading
            number={isCompanyMode ? 3 : 2}
          >
            Target Interview Role
          </SectionHeading>

          {jobDescription ? (

            <div className="glass-flat" style={{
              padding: 18
            }}>

              <strong>
                {jobDescription.title}
              </strong>

              <p style={{
                ...mutedStyle,
                marginTop: 6
              }}>
                Automatically selected from the vacancy.
              </p>

            </div>

          ) : (

            <>

              <div style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(190px, 1fr))',
                gap: 12
              }}>

                {ROLES.map(item => (

                  <button
                    type="button"
                    key={item}
                    className="glass-flat"
                    disabled={loading || loadingJD}
                    aria-pressed={role === item}
                    onClick={() => setRole(item)}
                    style={{
                      padding: 18,
                      color: 'inherit',
                      cursor: 'pointer',
                      fontWeight: 600,
                      border:
                        role === item
                          ? '2px solid #1890ff'
                          : '1px solid var(--border)',
                      borderRadius: 'var(--r-lg)'
                    }}
                  >
                    {item}
                  </button>

                ))}

              </div>

              {role === 'Custom' && (

                <input
                  className="form-input"
                  aria-label="Custom interview role"
                  placeholder="Enter your target role"
                  maxLength={150}
                  value={customRole}
                  disabled={loading}
                  onChange={event =>
                    setCustomRole(event.target.value)
                  }
                  style={{
                    ...inputStyle,
                    marginTop: 16
                  }}
                />

              )}

            </>

          )}

        </section>


        {/* Duration */}

        <section
          className="fade-up"
          style={sectionStyle}
        >

          <SectionHeading
            number={isCompanyMode ? 4 : 3}
          >
            Interview Duration
          </SectionHeading>

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12
          }}>

            {DURATIONS.map(item => (

              <button
                key={item}
                type="button"
                disabled={loading}
                aria-pressed={duration === item}
                onClick={() => setDuration(item)}
                className={
                  duration === item
                    ? 'btn btn-primary'
                    : 'btn btn-secondary'
                }
                style={{
                  flex: 1,
                  minWidth: 85
                }}
              >
                {item} min
              </button>

            ))}

          </div>

        </section>


        {/* Resume */}

        <section
          className="fade-up"
          style={sectionStyle}
        >

          <SectionHeading
            number={isCompanyMode ? 5 : 4}
          >
            Upload Your Resume (Optional)
          </SectionHeading>

          <div style={{
            border: '2px dashed var(--border)',
            borderRadius: 'var(--r-lg)',
            padding: 30,
            textAlign: 'center',
            background: 'var(--bg-card)'
          }}>

            <input
              ref={resumeInput}
              type="file"
              accept=".pdf,.docx"
              id="resume-upload"
              disabled={loading || extracting}
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />

            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading || extracting}
              onClick={() =>
                resumeInput.current?.click()
              }
              style={{ marginBottom: 12 }}
            >
              Choose PDF or DOCX
            </button>

            {extracting ? (

              <p>Extracting resume text...</p>

            ) : resume ? (

              <div>

                <p style={{
                  color: '#10b981',
                  fontWeight: 600
                }}>
                  {resume.name}
                </p>

                <p style={{
                  ...mutedStyle,
                  marginTop: 6
                }}>
                  {resume.wordCount} words extracted
                </p>

                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={loading}
                  onClick={() => {

                    setResume(null);

                    if (resumeInput.current) {

                      resumeInput.current.value = '';

                    }

                  }}
                  style={{ marginTop: 10 }}
                >
                  Remove Resume
                </button>

              </div>

            ) : (

              <p style={mutedStyle}>
                PDF or DOCX, maximum 5 MB.
              </p>

            )}

          </div>

        </section>


        {/* Job description */}

        <section
          className="fade-up"
          style={sectionStyle}
        >

          <SectionHeading
            number={isCompanyMode ? 6 : 5}
          >
            Job Description (Optional)
          </SectionHeading>

          <textarea
            className="form-input"
            aria-label="Job description"
            placeholder="Paste job requirements, responsibilities and required skills..."
            value={
              jobDescription
                ? jobDescription.description
                : jdText
            }
            maxLength={
              jobDescription
                ? undefined
                : 20000
            }
            readOnly={Boolean(jobDescription)}
            disabled={loading || loadingJD}
            onChange={event =>
              setJdText(event.target.value)
            }
            style={{
              width: '100%',
              minHeight: 210,
              resize: 'vertical'
            }}
          />

          <p style={{
            ...mutedStyle,
            marginTop: 10
          }}>

            {jobDescription
              ? 'Automatically retrieved JD. Use Edit as Manual JD to modify it.'
              : isCompanyMode
                ? 'If omitted, the agent searches for relevant references. Search results are not verified job descriptions.'
                : 'Optional role requirements for additional personalization. No company research will be performed.'}

          </p>

        </section>


        {/* Consent */}

        <section
          className="fade-up"
          style={sectionStyle}
        >

          <SectionHeading
            number={isCompanyMode ? 7 : 6}
          >
            AI Processing Consent
          </SectionHeading>

          <div className="glass-flat" style={{
            padding: 18
          }}>

            <label style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
              cursor: 'pointer'
            }}>

              <input
                type="checkbox"
                checked={consent}
                disabled={loading}
                onChange={event =>
                  setConsent(event.target.checked)
                }
                style={{
                  width: 18,
                  height: 18,
                  marginTop: 3,
                  flexShrink: 0
                }}
              />

              <span style={{
                fontSize: 13,
                color: 'var(--text-2)',
                lineHeight: 1.7
              }}>

                I consent to InterviewAI processing
                my company, target role, resume text,
                job description and interview answers
                using its backend and Google Gemini.

                My extracted candidate profile,
                retrieved reference material
                (which may include resume excerpts),
                job description, generated questions
                and interview results may be stored
                in my interview session.

                I understand that AI-generated
                information and externally retrieved
                references may be inaccurate.

              </span>

            </label>

          </div>

        </section>


        {/* Configuration summary */}

        {effectiveRole && (

          <div className="glass-flat" style={{
            padding: 22,
            marginBottom: 24
          }}>

            <h3 style={{ marginBottom: 16 }}>
              Interview Summary
            </h3>

            <div style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(145px, 1fr))',
              gap: 20
            }}>

              {[
                {
                  label: 'Mode',
                  value: isCompanyMode
                    ? 'Company-Specific'
                    : 'General'
                },
                {
                  label: 'Company',
                  value: effectiveCompany || 'None'
                },
                {
                  label: 'Role',
                  value: effectiveRole
                },
                {
                  label: 'Duration',
                  value: `${duration} min`
                },
                {
                  label: 'Resume',
                  value: resume
                    ? 'Provided'
                    : 'Not provided'
                },
                {
                  label: 'JD',
                  value: jobDescription
                    ? 'Automatically retrieved'
                    : jdText.trim()
                      ? 'Manually provided'
                      : 'Not provided'
                }
              ].map(item => (

                <div key={item.label}>

                  <p style={mutedStyle}>
                    {item.label}
                  </p>

                  <strong style={{
                    fontSize: 14,
                    overflowWrap: 'anywhere'
                  }}>
                    {item.value}
                  </strong>

                </div>

              ))}

            </div>

          </div>

        )}


        {loading && (

          <div
            role="status"
            className="glass-flat"
            style={{
              padding: 24,
              marginBottom: 20,
              textAlign: 'center'
            }}
          >

            <span className="spinner spinner-lg"/>

            <h3 style={{ marginTop: 16 }}>
              Preparing Your Interview
            </h3>

            <p style={{
              fontSize: 13,
              color: 'var(--text-2)',
              marginTop: 8
            }}>
              {loadingMessage}
            </p>

            <p style={{
              ...mutedStyle,
              marginTop: 8
            }}>
              Research and AI generation may take
              several seconds or longer when
              external services are busy.
            </p>

          </div>

        )}


        <button
          id="start-interview"
          type="button"
          className="btn btn-primary btn-lg"
          disabled={!ready}
          onClick={handleStart}
          style={{
            width: '100%',
            fontSize: 17,
            boxShadow: ready
              ? '0 8px 32px rgba(29,78,216,0.5)'
              : 'none'
          }}
        >

          {loading
            ? 'Preparing Interview...'
            : 'Start Personalized Interview'}

        </button>

        <p style={{
          ...mutedStyle,
          textAlign: 'center',
          marginTop: 14
        }}>
          Personalized interview preparation
          powered by Gemini, RAG and adaptive AI.
        </p>

      </main>

    </div>

  );

}
