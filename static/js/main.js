// --- State Management ---
let allReleases = []; // Raw releases data from server
let flatUpdates = []; // Flattened array of updates for easy filtering/indexing
let selectedUpdateIds = new Set(); // IDs of currently selected updates
let activeCategories = new Set(); // Selected category filters (empty = all)
let searchQuery = ''; // Current search text

// --- DOM Elements ---
const refreshBtn = document.getElementById('refreshBtn');
const refreshIcon = document.getElementById('refreshIcon');
const statusText = document.getElementById('statusText');
const statusIndicator = document.getElementById('statusIndicator');
const searchInput = document.getElementById('searchInput');
const clearSearch = document.getElementById('clearSearch');
const categoryFiltersContainer = document.getElementById('categoryFilters');
const selectionSummary = document.getElementById('selectionSummary');
const tweetSelectedBtn = document.getElementById('tweetSelectedBtn');
const clearSelectionBtn = document.getElementById('clearSelectionBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const themeToggle = document.getElementById('themeToggle');
const loadingState = document.getElementById('loadingState');
const errorState = document.getElementById('errorState');
const errorMessage = document.getElementById('errorMessage');
const retryBtn = document.getElementById('retryBtn');
const feedContainer = document.getElementById('feedContainer');

// Modal elements
const tweetModal = document.getElementById('tweetModal');
const tweetContent = document.getElementById('tweetContent');
const charCount = document.getElementById('charCount');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelTweetBtn = document.getElementById('cancelTweetBtn');
const publishTweetBtn = document.getElementById('publishTweetBtn');

// Toast notification
const toast = document.getElementById('toast');
const toastText = document.getElementById('toastText');

// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    
    // Refresh actions
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Search actions
    searchInput.addEventListener('input', handleSearch);
    clearSearch.addEventListener('click', () => {
        searchInput.value = '';
        handleSearch();
    });
    
    // Selection management actions
    tweetSelectedBtn.addEventListener('click', openMultiTweetComposer);
    clearSelectionBtn.addEventListener('click', clearSelection);
    exportCsvBtn.addEventListener('click', exportToCSV);
    
    // Modal actions
    closeModalBtn.addEventListener('click', closeComposer);
    cancelTweetBtn.addEventListener('click', closeComposer);
    publishTweetBtn.addEventListener('click', publishTweet);
    tweetContent.addEventListener('input', updateCharCount);
    
    // Theme toggle action
    themeToggle.addEventListener('change', handleThemeToggle);
    initializeTheme();
});

// --- API & Data Fetching ---
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading(true);
    updateSyncStatus(true);
    
    const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'success' || result.status === 'partial_error') {
            allReleases = result.data;
            processReleasesData();
            renderCategoryFilters();
            renderFeed();
            updateSelectionUI();
            
            // Format last updated time
            const lastUpdatedDate = new Date(result.last_updated * 1000);
            const timeString = lastUpdatedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            if (result.status === 'partial_error') {
                showToast('Fetched cached version. Feed is temporarily offline.', 'warning');
                statusText.textContent = `Offline (Cache: ${timeString})`;
                statusIndicator.classList.add('syncing');
            } else {
                if (forceRefresh) {
                    showToast('Release notes updated successfully!');
                }
                statusText.textContent = `Synced at ${timeString}`;
                statusIndicator.classList.remove('syncing');
            }
            
            showLoading(false);
        } else {
            throw new Error(result.message || 'Unknown error occurred');
        }
    } catch (error) {
        console.error('Fetch error:', error);
        showLoading(false);
        showError(error.message);
        statusText.textContent = 'Sync failed';
        statusIndicator.classList.add('syncing');
    } finally {
        updateSyncStatus(false);
    }
}

// Transform the grouped releases into a flat array of individual updates
function processReleasesData() {
    flatUpdates = [];
    
    allReleases.forEach((entry, entryIndex) => {
        entry.updates.forEach((update, updateIndex) => {
            const updateId = `${entryIndex}-${updateIndex}`;
            flatUpdates.push({
                id: updateId,
                date: entry.date,
                updated: entry.updated,
                link: entry.link,
                type: update.type,
                content: update.content,
                plainText: stripHtml(update.content)
            });
        });
    });
}

// --- UI State Toggles ---
function showLoading(isLoading) {
    if (isLoading) {
        loadingState.style.display = 'flex';
        feedContainer.style.display = 'none';
        errorState.style.display = 'none';
        refreshBtn.disabled = true;
    } else {
        loadingState.style.display = 'none';
        feedContainer.style.display = 'block';
        refreshBtn.disabled = false;
    }
}

function updateSyncStatus(isSyncing) {
    if (isSyncing) {
        refreshIcon.classList.add('rotate');
        statusText.textContent = 'Syncing...';
        statusIndicator.classList.add('syncing');
    } else {
        refreshIcon.classList.remove('rotate');
    }
}

function showError(msg) {
    loadingState.style.display = 'none';
    feedContainer.style.display = 'none';
    errorState.style.display = 'flex';
    errorMessage.textContent = msg;
}

// --- Sidebar Category Filters ---
function renderCategoryFilters() {
    // Count occurrences of each category
    const counts = {};
    flatUpdates.forEach(update => {
        counts[update.type] = (counts[update.type] || 0) + 1;
    });
    
    // Sort categories alphabetically
    const categories = Object.keys(counts).sort();
    
    categoryFiltersContainer.innerHTML = '';
    
    if (categories.length === 0) {
        categoryFiltersContainer.innerHTML = '<p class="selection-summary">No categories found</p>';
        return;
    }
    
    categories.forEach(category => {
        const isActive = activeCategories.has(category);
        const filterItem = document.createElement('div');
        filterItem.className = `filter-item ${isActive ? 'active' : ''}`;
        filterItem.dataset.category = category;
        
        filterItem.innerHTML = `
            <div class="filter-label">
                <span class="filter-checkbox">
                    <i class="fa-solid fa-check"></i>
                </span>
                <span>${category}</span>
            </div>
            <span class="filter-count">${counts[category]}</span>
        `;
        
        filterItem.addEventListener('click', () => toggleCategoryFilter(category));
        categoryFiltersContainer.appendChild(filterItem);
    });
}

function toggleCategoryFilter(category) {
    if (activeCategories.has(category)) {
        activeCategories.delete(category);
    } else {
        activeCategories.add(category);
    }
    renderCategoryFilters();
    renderFeed();
}

// --- Search Filter Logic ---
function handleSearch() {
    searchQuery = searchInput.value.trim().toLowerCase();
    
    if (searchQuery.length > 0) {
        clearSearch.style.display = 'block';
    } else {
        clearSearch.style.display = 'none';
    }
    
    renderFeed();
}

// --- Rendering the Updates Feed ---
function renderFeed() {
    feedContainer.innerHTML = '';
    
    // Filter the flat list of updates
    const filteredUpdates = flatUpdates.filter(update => {
        const matchesCategory = activeCategories.size === 0 || activeCategories.has(update.type);
        const matchesSearch = searchQuery === '' || 
                              update.plainText.toLowerCase().includes(searchQuery) ||
                              update.type.toLowerCase().includes(searchQuery) ||
                              update.date.toLowerCase().includes(searchQuery);
        return matchesCategory && matchesSearch;
    });
    
    if (filteredUpdates.length === 0) {
        feedContainer.innerHTML = `
            <div class="no-results">
                <i class="fa-solid fa-folder-open"></i>
                <h3>No updates found</h3>
                <p>Try adjusting your search query or filters.</p>
            </div>
        `;
        return;
    }
    
    // Group back by date for display
    const groups = {};
    filteredUpdates.forEach(update => {
        if (!groups[update.date]) {
            groups[update.date] = {
                date: update.date,
                link: update.link,
                items: []
            };
        }
        groups[update.date].items.push(update);
    });
    
    // Render groups in order of appearance (which is reverse chronological)
    Object.values(groups).forEach(group => {
        const dateGroup = document.createElement('div');
        dateGroup.className = 'date-group';
        
        const dateHeader = document.createElement('div');
        dateHeader.className = 'date-header';
        dateHeader.innerHTML = `
            <h3>${group.date}</h3>
            <div class="date-line"></div>
            <a href="${group.link}" class="icon-btn" target="_blank" rel="noopener noreferrer" title="View official release page">
                <i class="fa-solid fa-arrow-up-right-from-square"></i>
            </a>
        `;
        
        const updatesList = document.createElement('div');
        updatesList.className = 'updates-list';
        
        group.items.forEach(update => {
            const isSelected = selectedUpdateIds.has(update.id);
            const card = document.createElement('article');
            card.className = `update-card ${isSelected ? 'selected' : ''}`;
            card.dataset.id = update.id;
            
            // Map types to badge classes
            let badgeClass = 'badge-general';
            const typeLower = update.type.toLowerCase();
            if (typeLower.includes('feature')) badgeClass = 'badge-feature';
            else if (typeLower.includes('issue') || typeLower.includes('bug')) badgeClass = 'badge-issue';
            else if (typeLower.includes('deprecation')) badgeClass = 'badge-deprecation';
            
            card.innerHTML = `
                <div class="update-select-col">
                    <div class="card-checkbox" onclick="event.stopPropagation(); toggleSelection('${update.id}')">
                        <i class="fa-solid fa-check"></i>
                    </div>
                </div>
                <div class="update-content-col" onclick="toggleSelection('${update.id}')">
                    <header class="card-header-row">
                        <span class="badge ${badgeClass}">${update.type}</span>
                        <div class="card-actions" onclick="event.stopPropagation()">
                            <button class="icon-btn" onclick="copyUpdateText('${update.id}')" title="Copy to clipboard">
                                <i class="fa-regular fa-copy"></i>
                            </button>
                            <button class="icon-btn icon-btn-tweet" onclick="openSingleTweetComposer('${update.id}')" title="Tweet about this update">
                                <i class="fa-brands fa-x-twitter"></i>
                            </button>
                        </div>
                    </header>
                    <div class="update-description">
                        ${update.content}
                    </div>
                </div>
            `;
            
            updatesList.appendChild(card);
        });
        
        dateGroup.appendChild(dateHeader);
        dateGroup.appendChild(updatesList);
        feedContainer.appendChild(dateGroup);
    });
    
    // Ensure all anchor links inside descriptions open in new tabs
    const descLinks = feedContainer.querySelectorAll('.update-description a');
    descLinks.forEach(link => {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
    });
}

// --- Selection Management ---
function toggleSelection(id) {
    if (selectedUpdateIds.has(id)) {
        selectedUpdateIds.delete(id);
    } else {
        selectedUpdateIds.add(id);
    }
    
    // Update card styling directly without fully re-rendering the feed (better performance)
    const cards = feedContainer.querySelectorAll(`.update-card[data-id="${id}"]`);
    cards.forEach(card => {
        if (selectedUpdateIds.has(id)) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    });
    
    updateSelectionUI();
}

function clearSelection() {
    selectedUpdateIds.clear();
    const cards = feedContainer.querySelectorAll('.update-card');
    cards.forEach(card => card.classList.remove('selected'));
    updateSelectionUI();
}

function updateSelectionUI() {
    const count = selectedUpdateIds.size;
    selectedCount.textContent = count;
    
    if (count === 0) {
        selectionSummary.textContent = 'No updates selected';
        tweetSelectedBtn.disabled = true;
        clearSelectionBtn.disabled = true;
    } else if (count === 1) {
        selectionSummary.textContent = '1 update selected';
        tweetSelectedBtn.disabled = false;
        clearSelectionBtn.disabled = false;
    } else {
        selectionSummary.textContent = `${count} updates selected`;
        tweetSelectedBtn.disabled = false;
        clearSelectionBtn.disabled = false;
    }
}

// --- Clipboard Copy ---
function copyUpdateText(id) {
    const update = flatUpdates.find(u => u.id === id);
    if (!update) return;
    
    const textToCopy = `BigQuery Update (${update.date}) - [${update.type}]: ${update.plainText}\nDetails: ${update.link}`;
    
    navigator.clipboard.writeText(textToCopy)
        .then(() => {
            showToast('Update copied to clipboard!');
        })
        .catch(err => {
            console.error('Failed to copy: ', err);
            showToast('Failed to copy text', 'error');
        });
}

// --- Tweet Composer Dialog ---
function openSingleTweetComposer(id) {
    const update = flatUpdates.find(u => u.id === id);
    if (!update) return;
    
    const draftText = formatSingleTweet(update);
    openComposer(draftText);
}

function openMultiTweetComposer() {
    if (selectedUpdateIds.size === 0) return;
    
    // Sort selected updates chronologically / reverse order based on original list
    const selectedList = flatUpdates.filter(u => selectedUpdateIds.has(u.id));
    
    const draftText = formatMultiTweet(selectedList);
    openComposer(draftText);
}

function openComposer(text) {
    tweetContent.value = text;
    updateCharCount();
    tweetModal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Stop background scrolling
    tweetContent.focus();
}

function closeComposer() {
    tweetModal.style.display = 'none';
    document.body.style.overflow = '';
}

function updateCharCount() {
    const text = tweetContent.value;
    const len = text.length;
    charCount.textContent = len;
    
    charCount.className = '';
    if (len > 250 && len <= 280) {
        charCount.classList.add('warning');
    } else if (len > 280) {
        charCount.classList.add('danger');
    }
}

// Publishing logic: Opens X.com/intent in a new tab
function publishTweet() {
    const text = tweetContent.value;
    
    if (text.length > 280) {
        showToast('Tweet exceeds 280 characters!', 'error');
        return;
    }
    
    const encodedText = encodeURIComponent(text);
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
    
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    closeComposer();
    showToast('Redirected to X/Twitter!');
}

// --- Tweet Formatting and Truncation Helpers ---

// Formats a single update into a tweet, ensuring it fits the 280 character limit
function formatSingleTweet(update) {
    const prefix = `BigQuery Update (${update.date})\n[${update.type}]: `;
    const suffix = `\n\nDetails: ${update.link} #GoogleCloud`;
    
    // Calculate available characters for the main body
    const totalLimit = 280;
    
    // We treat URLs literally in JS, though Twitter counts them as 23 characters.
    // For safety, we can count the URL by its actual length or 23.
    // Let's count it as 23 for Twitter's actual limits.
    const urlLengthInTwitter = 23;
    const suffixLengthOnTwitter = `\n\nDetails: `.length + urlLengthInTwitter + ` #GoogleCloud`.length;
    const prefixLengthOnTwitter = prefix.length;
    
    const allowedBodyLen = totalLimit - prefixLengthOnTwitter - suffixLengthOnTwitter;
    
    let body = update.plainText;
    if (body.length > allowedBodyLen) {
        // Truncate and add ellipsis
        body = body.substring(0, allowedBodyLen - 3) + '...';
    }
    
    return `${prefix}${body}${suffix}`;
}

// Formats multiple selected updates into a thread/digest, ensuring it fits under 280 characters
function formatMultiTweet(updatesList) {
    const header = `BigQuery Release Updates ⚡\n`;
    
    // We'll put a link to the latest release notes. We use the link of the first one in the list.
    const latestLink = updatesList[0].link;
    const footer = `\nRead more: ${latestLink} #BigQuery`;
    
    const totalLimit = 280;
    const urlLengthInTwitter = 23;
    const footerLengthOnTwitter = `\nRead more: `.length + urlLengthInTwitter + ` #BigQuery`.length;
    const headerLength = header.length;
    
    const allowedBodyLen = totalLimit - headerLength - footerLengthOnTwitter;
    
    let bodyText = "";
    
    for (let i = 0; i < updatesList.length; i++) {
        const update = updatesList[i];
        const dateShort = update.date.replace(/, \d{4}/, ''); // Strip year to save characters (e.g. "June 15")
        const itemLine = `• ${dateShort} [${update.type}]: ${update.plainText}\n`;
        
        if ((bodyText + itemLine).length > allowedBodyLen) {
            // If we have at least one item, we add ellipsis and stop
            if (bodyText.length > 0) {
                bodyText = bodyText.substring(0, allowedBodyLen - 4) + '...\n';
            } else {
                // First item is too long itself, truncate it
                bodyText = itemLine.substring(0, allowedBodyLen - 4) + '...\n';
            }
            break;
        } else {
            bodyText += itemLine;
        }
    }
    
    return `${header}${bodyText}${footer}`;
}

// Utility function to strip HTML tags and normalize spaces
function stripHtml(html) {
    const tmp = document.createElement("DIV");
    tmp.innerHTML = html;
    
    // Replace list items with bullets, newlines
    const listItems = tmp.querySelectorAll('li');
    listItems.forEach(li => {
        li.prepend('• ');
        li.append('\n');
    });
    
    let text = tmp.textContent || tmp.innerText || "";
    
    // Clean up excessive whitespace/newlines
    text = text.replace(/\n\s*\n/g, '\n\n');
    text = text.replace(/[ \t]+/g, ' ');
    return text.trim();
}

// --- Custom Toast Notification ---
let toastTimeout;
function showToast(message, type = 'success') {
    clearTimeout(toastTimeout);
    
    toastText.textContent = message;
    
    // Set toast style based on type
    toast.className = 'toast'; // Reset
    if (type === 'error') {
        toast.style.borderColor = 'var(--badge-issue-text)';
        toast.querySelector('i').className = 'fa-solid fa-triangle-exclamation';
        toast.querySelector('i').style.color = 'var(--badge-issue-text)';
    } else if (type === 'warning') {
        toast.style.borderColor = 'var(--badge-deprecation-text)';
        toast.querySelector('i').className = 'fa-solid fa-circle-info';
        toast.querySelector('i').style.color = 'var(--badge-deprecation-text)';
    } else {
        toast.style.borderColor = 'var(--primary-blue)';
        toast.querySelector('i').className = 'fa-solid fa-circle-check';
        toast.querySelector('i').style.color = 'var(--badge-feature-text)';
    }
    
    toast.style.display = 'flex';
    
    toastTimeout = setTimeout(() => {
        toast.style.display = 'none';
    }, 4000);
}

// --- CSV Export Utility ---
function exportToCSV() {
    let updatesToExport = [];
    
    if (selectedUpdateIds.size > 0) {
        updatesToExport = flatUpdates.filter(u => selectedUpdateIds.has(u.id));
    } else {
        // Fallback to currently filtered updates
        updatesToExport = flatUpdates.filter(update => {
            const matchesCategory = activeCategories.size === 0 || activeCategories.has(update.type);
            const matchesSearch = searchQuery === '' || 
                                  update.plainText.toLowerCase().includes(searchQuery) ||
                                  update.type.toLowerCase().includes(searchQuery) ||
                                  update.date.toLowerCase().includes(searchQuery);
            return matchesCategory && matchesSearch;
        });
    }
    
    if (updatesToExport.length === 0) {
        showToast('No updates available to export', 'warning');
        return;
    }
    
    const headers = ['Date', 'Category', 'Description', 'Link'];
    const csvRows = [headers.join(',')];
    
    updatesToExport.forEach(update => {
        const row = [
            escapeCSV(update.date),
            escapeCSV(update.type),
            escapeCSV(update.plainText),
            escapeCSV(update.link)
        ];
        csvRows.push(row.join(','));
    });
    
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    
    link.setAttribute("href", url);
    link.setAttribute("download", `bigquery_release_notes_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast(`Exported ${updatesToExport.length} updates to CSV!`);
}

function escapeCSV(val) {
    if (val === undefined || val === null) return '';
    let stringVal = String(val);
    stringVal = stringVal.replace(/"/g, '""');
    if (stringVal.includes(',') || stringVal.includes('"') || stringVal.includes('\n') || stringVal.includes('\r')) {
        stringVal = `"${stringVal}"`;
    }
    return stringVal;
}

// --- Theme Toggle ---
function handleThemeToggle() {
    if (themeToggle.checked) {
        document.body.classList.add('light-mode');
        localStorage.setItem('theme', 'light');
    } else {
        document.body.classList.remove('light-mode');
        localStorage.setItem('theme', 'dark');
    }
}

function initializeTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        themeToggle.checked = true;
        document.body.classList.add('light-mode');
    } else {
        themeToggle.checked = false;
        document.body.classList.remove('light-mode');
    }
}
