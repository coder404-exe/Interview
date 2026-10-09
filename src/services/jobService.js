
const API_BASE = 'http://127.0.0.1:8000';

async function request(
  endpoint,
  params = {},
  timeout = 60000
) {
  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    timeout
  );

  try {
    const query = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        query.set(key, String(value));
      }
    });

    const queryString = query.toString();

    const url =
      `${API_BASE}${endpoint}` +
      (queryString ? `?${queryString}` : '');

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      },
      signal: controller.signal
    });

    let result;

    try {
      result = await response.json();
    } catch {
      throw new Error(
        'Backend returned an invalid response.'
      );
    }

    if (!response.ok) {
      const detail = result?.detail;

      const message =
        typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map(item => item.msg).join(', ')
            : 'Job discovery request failed.';

      throw new Error(message);
    }

    if (
      result?.status !== 'success' ||
      !result?.data
    ) {
      throw new Error(
        'Unexpected job discovery response.'
      );
    }

    return result.data;

  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(
        'Job discovery timed out. Please try again.'
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        'Unable to connect to the InterviewAI backend.'
      );
    }

    throw error;

  } finally {
    clearTimeout(timer);
  }
}


export const jobService = {

  async getCompanies() {
    const result = await request(
      '/api/jobs/companies',
      {},
      10000
    );

    if (!Array.isArray(result.companies)) {
      throw new Error(
        'Invalid company list received.'
      );
    }

    return result;
  },


  async searchJobs({
    company,
    search = '',
    location = 'India',
    country = 'in',
    limit = 50,
    offset = 0
  }) {

    if (!company?.trim()) {
      throw new Error(
        'Please select or enter a company.'
      );
    }

    const result = await request(
      '/api/jobs/search',
      {
        company: company.trim(),
        search: search.trim(),
        location: location.trim(),
        country,
        limit,
        offset
      },
      60000
    );

    if (!Array.isArray(result.jobs)) {
      throw new Error(
        'Invalid vacancy list received.'
      );
    }

    return result;
  },


  async getJobDescription({
    company,
    jobId
  }) {

    if (!company?.trim() || !jobId) {
      throw new Error(
        'Please select a valid vacancy.'
      );
    }

    const result = await request(
      '/api/jobs/description',
      {
        company: company.trim(),
        job_id: jobId
      },
      60000
    );

    if (
      typeof result.description !== 'string' ||
      !result.description.trim()
    ) {
      throw new Error(
        'Job description is unavailable. ' +
        'Please enter the JD manually.'
      );
    }

    return result;
  }

};

export default jobService;
