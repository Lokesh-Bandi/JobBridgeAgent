/**
 * JobBridge – Content script
 * Injects "Generate Referral Message" on LinkedIn job pages and company career pages.
 * Extracts job title, company name, and job description; sends to backend; shows result and "Find People" action.
 */

(function () {
  'use strict';

  const CONFIG_KEY = 'jobbridge_config';
  const DEFAULT_API_BASE = 'http://localhost:8080';

  /** Get extension config (API base + optional location) from storage. */
  function getConfig() {
    return new Promise((resolve, reject) => {
      try {
        chrome.storage.sync.get([CONFIG_KEY], (data) => {
          if (chrome.runtime.lastError) {
            reject(new Error('Extension context invalidated. Please refresh this page.'));
            return;
          }
          const c = data[CONFIG_KEY] || {};
          resolve({
            apiBase: (c.apiBase || DEFAULT_API_BASE).replace(/\/$/, ''),
            location: c.location ? String(c.location).trim() : ''
          });
        });
      } catch (e) {
        reject(new Error('Extension context invalidated. Please refresh this page.'));
      }
    });
  }

  /** Detect if current page is LinkedIn jobs. */
  function isLinkedInJobPage() {
    return /linkedin\.com\/jobs/.test(window.location.href) || /linkedin\.com\/job\//.test(window.location.href);
  }

  /** Extract job title, company, and full description from LinkedIn job page (DOM-based). */
  function extractFromLinkedIn() {
    // Try multiple selector strategies for title
    const titleSelectors = [
      '.job-details-jobs-unified-top-card__job-title',
      '.jobs-unified-top-card__job-title',
      '.t-24.t-bold',
      '[data-tracking-control-name="public_jobs_topcard-title"]',
      'h1.topcard__title',
      'h2.topcard__title',
      '.jobs-details__main-content h1',
      '.jobs-details-top-card__job-title',
      'h1',
      'h2'
    ];
    let titleEl = null;
    for (const sel of titleSelectors) {
      titleEl = document.querySelector(sel);
      if (titleEl && titleEl.textContent.trim().length > 0 && titleEl.textContent.trim().length < 300) break;
    }

    // Try multiple selector strategies for company
    const companySelectors = [
      '.job-details-jobs-unified-top-card__company-name',
      '.jobs-unified-top-card__company-name',
      '.job-details-jobs-unified-top-card__primary-description a',
      '[data-tracking-control-name="public_jobs_topcard-org_name"]',
      '.topcard__org-name-link',
      '.topcard__flavor',
      '.jobs-details-top-card__company-url',
      '[class*="company-name"]',
      'a[data-tracking-control-name*="company"]'
    ];
    let companyEl = null;
    for (const sel of companySelectors) {
      companyEl = document.querySelector(sel);
      if (companyEl && companyEl.textContent.trim().length > 0 && companyEl.textContent.trim().length < 200) break;
    }

    // Try multiple selector strategies for description
    const descSelectors = [
      '.jobs-box__html-content',
      '.jobs-description__content',
      '.jobs-description-content__text',
      '.jobs-description',
      '.jobs-description-content',
      '.jobs-box--generic-rail',
      '[class*="description-content"]',
      '[class*="job-description"]',
      '#job-details',
      'article[class*="jobs"]',
      '.scaffold-layout__detail'
    ];
    let descEl = null;
    for (const sel of descSelectors) {
      descEl = document.querySelector(sel);
      if (descEl && descEl.textContent.trim().length > 100) break;
    }

    let jobTitle = (titleEl && titleEl.textContent.trim()) || '';
    let company = (companyEl && companyEl.textContent.trim()) || '';
    let jobDescription = (descEl && descEl.textContent.trim()) || '';

    // Aggressive fallback: search all text content if specific selectors fail
    if (!jobDescription || jobDescription.length < 100) {
      // Try to find any div with substantial job description text
      const allDivs = document.querySelectorAll('div');
      for (const div of allDivs) {
        const text = div.textContent.trim();
        // Look for job description markers
        if (text.length > 500 && 
            (text.includes('responsibilities') || 
             text.includes('requirements') || 
             text.includes('qualifications') ||
             text.includes('What we') ||
             text.includes('Key Focus') ||
             text.includes('experience'))) {
          jobDescription = text;
          break;
        }
      }
    }

    // Extract company from description if not found (e.g. "at Uniqode")
    if (!company && jobDescription) {
      const companyMatch = jobDescription.match(/at ([A-Z][a-zA-Z0-9\s&]+)[\.\?!]/);
      if (companyMatch) {
        company = companyMatch[1].trim();
      }
    }

    // Extract title from page title as fallback
    if (!jobTitle) {
      const pageTitle = document.title;
      // LinkedIn titles are often like "Job Title - Company | LinkedIn"
      const match = pageTitle.match(/^(.+?)\s*[-–|]\s*(.+?)\s*\|?\s*LinkedIn/i);
      if (match) {
        jobTitle = match[1].trim();
        if (!company && match[2]) company = match[2].trim();
      }
    }

    console.log('[JobBridge] LinkedIn extraction:', { jobTitle, company, descLength: jobDescription.length });
    return { jobTitle, company, jobDescription };
  }

  /** Generic extraction for non-LinkedIn career pages: try common selectors. */
  function extractFromGenericCareersPage() {
    const selectors = {
      title: [
        'h1',
        '[class*="job-title"]',
        '[class*="jobtitle"]',
        '[id*="job-title"]',
        '[class*="title"]',
        '.title',
        'h2'
      ],
      company: [
        '[class*="company"]',
        '[class*="employer"]',
        '[class*="organization"]',
        'header a',
        '.company-name',
        '[id*="company"]'
      ],
      description: [
        '[class*="job-description"]',
        '[class*="description"]',
        '[id*="description"]',
        '.content',
        'main',
        'article',
        '[role="main"]'
      ]
    };

    const first = (list, fn) => {
      for (const sel of list) {
        const el = typeof sel === 'string' ? document.querySelector(sel) : null;
        if (el && fn(el)) return el.textContent.trim();
      }
      return '';
    };

    let jobTitle = first(selectors.title, (el) => el.textContent.length > 0 && el.textContent.length < 300) || '';
    if (!jobTitle) {
      const h1 = document.querySelector('h1');
      if (h1) jobTitle = h1.textContent.trim();
    }
    
    let company = first(selectors.company, (el) => el.textContent.length > 0 && el.textContent.length < 150) || '';
    // Try to extract from URL as last resort (e.g. careers.company.com)
    if (!company) {
      const host = window.location.hostname;
      const parts = host.split('.');
      if (parts.length >= 2) {
        company = parts[parts.length - 2];
        company = company.charAt(0).toUpperCase() + company.slice(1);
      }
    }
    
    let jobDescription = '';
    for (const sel of selectors.description) {
      const descEl = document.querySelector(sel);
      if (descEl && descEl.textContent.trim().length > 200) {
        jobDescription = descEl.textContent.trim().slice(0, 15000);
        break;
      }
    }

    console.log('[JobBridge] Generic extraction:', { jobTitle, company, descLength: jobDescription.length });
    return { jobTitle, company, jobDescription };
  }

  /** Get extracted data from current page. */
  function getPageJobData() {
    if (isLinkedInJobPage()) {
      return extractFromLinkedIn();
    }
    return extractFromGenericCareersPage();
  }

  /** Show modal panel with generated message and "Find People" button. */
  function showResultPanel(data) {
    const existing = document.getElementById('jobbridge-panel-root');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'jobbridge-panel-root';

    const overlay = document.createElement('div');
    overlay.className = 'jobbridge-overlay';
    overlay.addEventListener('click', () => root.remove());

    const categoryClass = (data.category || '').toLowerCase().includes('full') ? 'category-fullstack' : 'category-backend';
    const categoryLabel = data.category === 'Full-Stack' ? 'Full-Stack Engineer' : 'Backend Engineer';

    const panel = document.createElement('div');
    panel.className = 'jobbridge-panel';
    panel.innerHTML = `
      <div class="jobbridge-panel-wrapper">
        <button type="button" class="close-btn" aria-label="Close">&times;</button>
        <h3>Referral message</h3>
        <span class="category-badge ${categoryClass}">${categoryLabel}</span>
        <div class="message-box">${escapeHtml(data.referralMessage || '')}</div>
        <p class="helper-note">💡 Replace <strong>{Name}</strong> with the person's actual first name when sending.</p>
        <p class="helper-note">Message 5–8 engineers for best response rate.</p>
        <div class="btn-row">
          <button type="button" class="jobbridge-btn" id="jobbridge-copy-btn">Copy message</button>
          <button type="button" class="jobbridge-btn btn-secondary" id="jobbridge-find-people-btn">Find people at ${escapeHtml(data.company || 'this company')}</button>
        </div>
      </div>
    `;

    const closeBtn = panel.querySelector('.close-btn');
    closeBtn.addEventListener('click', () => root.remove());

    const copyBtn = panel.querySelector('#jobbridge-copy-btn');
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(data.referralMessage || '').then(() => {
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = 'Copy message'; }, 2000);
      });
    });

    const findPeopleBtn = panel.querySelector('#jobbridge-find-people-btn');
    findPeopleBtn.addEventListener('click', () => {
      getConfig().then((config) => {
        const url = data.linkedinSearchUrl || buildLinkedInSearchUrl(data.company, config.location);
        window.open(url, '_blank', 'noopener');
      });
    });

    root.appendChild(overlay);
    root.appendChild(panel);
    document.body.appendChild(root);
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /** Build LinkedIn people search URL: company + engineer titles; optional location (e.g. India) from config. */
  function buildLinkedInSearchUrl(company, location) {
    const titles = ['Software Engineer', 'Backend Engineer', 'Senior Software Engineer', 'Staff Engineer'];
    let keywords = titles.join(' OR ');
    
    // Add company to keywords (LinkedIn's currentCompany filter needs company URN/ID, not name)
    if (company) {
      keywords = `(${keywords}) AND ${company}`;
    }
    
    // Add location to keywords if specified
    if (location) {
      keywords += ` AND ${location}`;
    }
    
    const encodedKeywords = encodeURIComponent(keywords);
    const url = `https://www.linkedin.com/search/results/people/?keywords=${encodedKeywords}&origin=SWITCH_SEARCH_VERTICAL`;
    return url;
  }

  /** Show error panel with optional manual input fallback. */
  function showErrorPanel(message, allowManualInput = false) {
    const existing = document.getElementById('jobbridge-panel-root');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'jobbridge-panel-root';
    const overlay = document.createElement('div');
    overlay.className = 'jobbridge-overlay';
    overlay.addEventListener('click', () => root.remove());
    const panel = document.createElement('div');
    panel.className = 'jobbridge-panel';
    
    let manualInputHtml = '';
    if (allowManualInput) {
      manualInputHtml = `
        <div style="margin-top: 16px; padding-top: 16px; border-top: 1px solid #e0e0e0;">
          <p style="font-size: 13px; margin-bottom: 8px;">Or enter details manually:</p>
          <input type="text" id="manual-title" placeholder="Job Title" style="width: 100%; padding: 8px; margin-bottom: 8px; border: 1px solid #ccc; border-radius: 4px; font-size: 13px;">
          <input type="text" id="manual-company" placeholder="Company Name" style="width: 100%; padding: 8px; margin-bottom: 8px; border: 1px solid #ccc; border-radius: 4px; font-size: 13px;">
          <textarea id="manual-description" placeholder="Job Description (paste full text)" style="width: 100%; padding: 8px; margin-bottom: 8px; border: 1px solid #ccc; border-radius: 4px; font-size: 13px; min-height: 100px; font-family: inherit;"></textarea>
          <button type="button" class="jobbridge-btn" id="manual-submit-btn">Generate from manual input</button>
        </div>
      `;
    }
    
    panel.innerHTML = `
      <div class="jobbridge-panel-wrapper">
        <button type="button" class="close-btn" aria-label="Close">&times;</button>
        <h3>Error</h3>
        <p class="jobbridge-error">${escapeHtml(message)}</p>
        ${manualInputHtml}
      </div>
    `;
    panel.querySelector('.close-btn').addEventListener('click', () => root.remove());
    
    if (allowManualInput) {
      const submitBtn = panel.querySelector('#manual-submit-btn');
      submitBtn.addEventListener('click', async () => {
        const title = panel.querySelector('#manual-title').value.trim();
        const company = panel.querySelector('#manual-company').value.trim();
        const description = panel.querySelector('#manual-description').value.trim();
        
        if (!title && !company && !description) {
          alert('Please enter at least job title or description');
          return;
        }
        
        root.remove();
        await callBackendWithData({ jobTitle: title, company: company, jobDescription: description });
      });
    }
    
    root.appendChild(overlay);
    root.appendChild(panel);
    document.body.appendChild(root);
  }

  /** Main: call backend and show result or error. */
  async function generateReferralMessage() {
    const btn = document.getElementById('jobbridge-inject-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Generating…';
    }

    try {
      // Wait a bit for page to fully load (especially for SPAs like LinkedIn)
      await new Promise(resolve => setTimeout(resolve, 500));

      const { jobTitle, company, jobDescription } = getPageJobData();
      console.log('[JobBridge] Extracted data:', { jobTitle, company, descLength: jobDescription?.length || 0 });
      
      if (!jobTitle && !company && !jobDescription) {
        showErrorPanel('Could not extract job details from this page. Please use manual input below.', true);
        if (btn) { btn.disabled = false; btn.textContent = 'Generate Referral Message'; }
        return;
      }
      
      // Relaxed check: if we have at least job description or title, proceed
      if (!jobDescription && !jobTitle) {
        showErrorPanel('Could not find enough job details. Please use manual input below.', true);
        if (btn) { btn.disabled = false; btn.textContent = 'Generate Referral Message'; }
        return;
      }
      
      await callBackendWithData({ jobTitle, company, jobDescription });
    } catch (e) {
      if (e.message && e.message.includes('Extension context invalidated')) {
        showErrorPanel('Extension was reloaded. Please refresh this page (F5) and try again.', false);
      } else {
        showErrorPanel(e.message || 'An unexpected error occurred.', false);
      }
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Generate Referral Message';
      }
    }
  }

  /** Separate function to call backend with data (reused for auto + manual). */
  async function callBackendWithData(data) {
    const btn = document.getElementById('jobbridge-inject-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Generating…';
    }

    try {
      const config = await getConfig();
      const apiBase = config.apiBase;
      const url = `${apiBase}/api/referral/generate`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Request failed: ${res.status}`);
      }

      const result = await res.json();
      showResultPanel(result);
    } catch (e) {
      if (e.message && e.message.includes('Extension context invalidated')) {
        showErrorPanel('Extension was reloaded. Please refresh this page (F5) and try again.', false);
      } else {
        const apiBase = DEFAULT_API_BASE; // fallback
        showErrorPanel(e.message || 'Failed to generate referral message. Is the backend running at ' + apiBase + '?', false);
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Generate Referral Message';
      }
    }
  }

  /** Inject the floating "Generate Referral Message" button into the page. */
  function injectButton() {
    if (document.getElementById('jobbridge-inject-btn')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'jobbridge-inject-btn';
    btn.className = 'jobbridge-btn';
    btn.textContent = 'Generate Referral Message';
    btn.addEventListener('click', generateReferralMessage);

    Object.assign(btn.style, {
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      zIndex: '2147483644'
    });

    document.body.appendChild(btn);
  }

  /** Run when DOM is ready; re-run on SPA navigation if needed. */
  function init() {
    injectButton();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Re-inject on URL change (LinkedIn is SPA)
  let lastUrl = location.href;
  const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      setTimeout(injectButton, 500);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();
