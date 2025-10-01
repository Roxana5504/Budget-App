// ============================================
// SUPABASE CONFIGURATION
// ============================================
// Replace these placeholders with your actual Supabase credentials
const SUPABASE_URL = "https://mgdqtbszhcegywosietz.supabase.co" // e.g., 'https://your-project-ref.supabase.co'
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1nZHF0YnN6aGNlZ3l3b3NpZXR6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkyOTU3MjksImV4cCI6MjA3NDg3MTcyOX0.mj4vxuqcDPCdKzr8ideQ_N-0fvVXLj2noQk4mB0KZBQ" // Your anon/public key

// Initialize Supabase client
var supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

// ============================================
// GLOBAL STATE
// ============================================
var currentWeekId = null
var allWeeks = []
var currentWeekExpenses = []
var currentWeekIncomes = []
var selectedMonth = null // null means current month
var selectedYear = new Date().getFullYear()

// ============================================
// UTILITY FUNCTIONS
// ============================================

// Format date as DD.MM.YYYY
function formatDate(dateString) {
  const date = new Date(dateString)
  const day = String(date.getDate()).padStart(2, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const year = date.getFullYear()
  return `${day}.${month}.${year}`
}

// Format currency in pounds
function formatCurrency(amount) {
  return `£${parseFloat(amount).toFixed(2)}`
}

// Get week label or auto-generate from dates
function getWeekLabel(week) {
  if (week.label && week.label.trim() !== "") {
    return week.label
  }
  return `Week ${formatDate(week.start_date)} - ${formatDate(week.end_date)}`
}

// Check if today is Saturday or Sunday
function shouldShowReminder() {
  const today = new Date().getDay()
  return today === 0 || today === 6 // 0 = Sunday, 6 = Saturday
}

// Show/hide reminder banner
function updateReminderBanner() {
  const banner = document.getElementById("reminder-banner")
  if (shouldShowReminder()) {
    banner.style.display = "block"
  } else {
    banner.style.display = "none"
  }
}

// Get month name from index (0-11)
function getMonthName(monthIndex) {
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ]
  return months[monthIndex]
}

// ============================================
// DATABASE OPERATIONS
// ============================================

// Fetch all weeks
async function fetchWeeks() {
  const { data, error } = await supabase
    .from("weeks")
    .select("*")
    .order("start_date", { ascending: false })

  if (error) {
    console.error("Error fetching weeks:", error)
    return []
  }
  return data
}

// Fetch expenses for a week
async function fetchExpenses(weekId) {
  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .eq("week_id", weekId)
    .order("date", { ascending: false })

  if (error) {
    console.error("Error fetching expenses:", error)
    return []
  }
  return data
}

// Fetch incomes for a week
async function fetchIncomes(weekId) {
  const { data, error } = await supabase
    .from("incomes")
    .select("*")
    .eq("week_id", weekId)
    .order("date", { ascending: false })

  if (error) {
    console.error("Error fetching incomes:", error)
    return []
  }
  return data
}

// Fetch all expenses for a specific month and year
async function fetchExpensesByMonth(month, year) {
  // Fetch all expenses
  const { data, error } = await supabase.from("expenses").select("*")

  if (error) {
    console.error("Error fetching expenses by month:", error)
    return []
  }

  // Filter by month and year on the client side
  return data.filter((expense) => {
    const expenseDate = new Date(expense.date)
    return (
      expenseDate.getMonth() === month && expenseDate.getFullYear() === year
    )
  })
}

// Fetch all incomes for a specific month and year
async function fetchIncomesByMonth(month, year) {
  // Fetch all incomes
  const { data, error } = await supabase.from("incomes").select("*")

  if (error) {
    console.error("Error fetching incomes by month:", error)
    return []
  }

  // Filter by month and year on the client side
  return data.filter((income) => {
    const incomeDate = new Date(income.date)
    return incomeDate.getMonth() === month && incomeDate.getFullYear() === year
  })
}

// Add a new week
async function addWeek(startDate, endDate, label) {
  const { data, error } = await supabase
    .from("weeks")
    .insert([{ start_date: startDate, end_date: endDate, label: label }])
    .select()

  if (error) {
    console.error("Error adding week:", error)
    return null
  }
  return data[0]
}

// Add a new expense
async function addExpense(weekId, date, amount, category, description) {
  const { data, error } = await supabase
    .from("expenses")
    .insert([
      {
        week_id: weekId,
        date: date,
        amount: amount,
        category: category,
        description: description,
      },
    ])
    .select()

  if (error) {
    console.error("Error adding expense:", error)
    return null
  }
  return data[0]
}

// Add a new income
async function addIncome(weekId, date, amount) {
  const { data, error } = await supabase
    .from("incomes")
    .insert([
      {
        week_id: weekId,
        date: date,
        amount: amount,
      },
    ])
    .select()

  if (error) {
    console.error("Error adding income:", error)
    return null
  }
  return data[0]
}

// Delete an expense
async function deleteExpense(expenseId) {
  const { error } = await supabase.from("expenses").delete().eq("id", expenseId)

  if (error) {
    console.error("Error deleting expense:", error)
    return false
  }
  return true
}

// Delete an income
async function deleteIncome(incomeId) {
  const { error } = await supabase.from("incomes").delete().eq("id", incomeId)

  if (error) {
    console.error("Error deleting income:", error)
    return false
  }
  return true
}

// Delete a week (and all associated expenses and incomes via CASCADE)
async function deleteWeek(weekId) {
  const { error } = await supabase.from("weeks").delete().eq("id", weekId)

  if (error) {
    console.error("Error deleting week:", error)
    return false
  }
  return true
}

// ============================================
// MONTHLY NAVIGATION
// ============================================

// Render monthly navigation grid
function renderMonthlyNavigation() {
  const container = document.getElementById("monthly-nav-grid")
  container.innerHTML = ""

  const currentDate = new Date()
  const currentMonth = currentDate.getMonth()
  const currentYear = currentDate.getFullYear()

  for (let i = 0; i < 12; i++) {
    const monthCard = document.createElement("div")
    monthCard.className = "month-card"

    // Highlight current month if no selection, or highlight selected month
    if ((selectedMonth === null && i === currentMonth) || selectedMonth === i) {
      monthCard.classList.add("active")
    }

    monthCard.innerHTML = `<span>${getMonthName(i)}</span>`
    monthCard.addEventListener("click", () => selectMonth(i))
    container.appendChild(monthCard)
  }
}

// Select a month
async function selectMonth(monthIndex) {
  selectedMonth = monthIndex
  renderMonthlyNavigation()
  await renderMonthlyStats()
}

// ============================================
// DASHBOARD VIEW
// ============================================

// Calculate total expenses for a week
async function calculateWeekExpenses(weekId) {
  const expenses = await fetchExpenses(weekId)
  return expenses.reduce((sum, expense) => sum + parseFloat(expense.amount), 0)
}

// Render weeks grid
async function renderWeeksGrid() {
  const weeksGrid = document.getElementById("weeks-grid")
  weeksGrid.innerHTML = ""

  if (allWeeks.length === 0) {
    weeksGrid.innerHTML =
      '<p style="color: var(--text-secondary); text-align: center; padding: 40px;">No weeks added yet. Click "Add Week" to get started!</p>'
    return
  }

  for (const week of allWeeks) {
    const expenses = await fetchExpenses(week.id)
    const incomes = await fetchIncomes(week.id)

    const totalExpenses = expenses.reduce(
      (sum, e) => sum + parseFloat(e.amount),
      0
    )
    const totalIncomes = incomes.reduce(
      (sum, i) => sum + parseFloat(i.amount),
      0
    )
    const balance = totalIncomes - totalExpenses

    const weekCard = document.createElement("div")
    weekCard.className = "week-card"
    weekCard.innerHTML = `
            <div class="week-card-header">
                <h3>${getWeekLabel(week)}</h3>
                <button class="btn-icon week-delete-btn" onclick="deleteWeekHandler('${
                  week.id
                }'); event.stopPropagation();">🗑️</button>
            </div>
            <div class="week-info">
                <span>📅 ${formatDate(week.start_date)} - ${formatDate(
      week.end_date
    )}</span>
            </div>
            <div class="week-summary">
                <div class="summary-item">
                    <div class="label">Expenses</div>
                    <div class="amount negative">-${formatCurrency(
                      totalExpenses
                    )}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Income</div>
                    <div class="amount positive">+${formatCurrency(
                      totalIncomes
                    )}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Balance</div>
                    <div class="amount ${
                      balance >= 0 ? "positive" : "negative"
                    }">${balance >= 0 ? "+" : ""}${formatCurrency(
      balance
    )}</div>
                </div>
            </div>
        `

    weekCard.addEventListener("click", () => openWeekDetails(week.id))
    weeksGrid.appendChild(weekCard)
  }
}

// Sort weeks
function sortWeeks(criteria) {
  switch (criteria) {
    case "newest":
      allWeeks.sort((a, b) => new Date(b.start_date) - new Date(a.start_date))
      break
    case "oldest":
      allWeeks.sort((a, b) => new Date(a.start_date) - new Date(b.start_date))
      break
    case "highest":
    case "lowest":
      // Will be implemented with async sorting
      sortWeeksByExpenses(criteria)
      return
  }
  renderWeeksGrid()
}

// Sort weeks by expenses (async)
async function sortWeeksByExpenses(criteria) {
  const weeksWithExpenses = await Promise.all(
    allWeeks.map(async (week) => {
      const totalExpenses = await calculateWeekExpenses(week.id)
      return { ...week, totalExpenses }
    })
  )

  if (criteria === "highest") {
    weeksWithExpenses.sort((a, b) => b.totalExpenses - a.totalExpenses)
  } else {
    weeksWithExpenses.sort((a, b) => a.totalExpenses - b.totalExpenses)
  }

  allWeeks = weeksWithExpenses
  renderWeeksGrid()
}

// Helper function to determine which month a week belongs to based on majority of days
function getWeekMajorityMonth(startDate, endDate) {
  const start = new Date(startDate)
  const end = new Date(endDate)

  // Count days in each month
  const monthDayCounts = {}

  for (
    let date = new Date(start);
    date <= end;
    date.setDate(date.getDate() + 1)
  ) {
    const monthYear = `${date.getMonth()}-${date.getFullYear()}`
    monthDayCounts[monthYear] = (monthDayCounts[monthYear] || 0) + 1
  }

  // Find the month with the most days
  let maxDays = 0
  let majorityMonthYear = null

  for (const [monthYear, days] of Object.entries(monthDayCounts)) {
    if (days > maxDays) {
      maxDays = days
      majorityMonthYear = monthYear
    }
  }

  if (majorityMonthYear) {
    const [month, year] = majorityMonthYear.split("-").map(Number)
    return { month, year }
  }

  return null
}

// Calculate monthly statistics based on week majority
async function calculateMonthlyStats() {
  const month = selectedMonth !== null ? selectedMonth : new Date().getMonth()
  const year = selectedYear

  // Get all weeks that belong to this month based on majority rule
  const weeksInMonth = allWeeks.filter((week) => {
    const majority = getWeekMajorityMonth(week.start_date, week.end_date)
    return majority && majority.month === month && majority.year === year
  })

  if (weeksInMonth.length === 0) {
    return null
  }

  let totalExpenses = 0
  let totalIncomes = 0
  const categoryTotals = {}

  // For each week in this month, fetch all its expenses and incomes
  for (const week of weeksInMonth) {
    const expenses = await fetchExpenses(week.id)
    const incomes = await fetchIncomes(week.id)

    expenses.forEach((expense) => {
      totalExpenses += parseFloat(expense.amount)
      if (!categoryTotals[expense.category]) {
        categoryTotals[expense.category] = 0
      }
      categoryTotals[expense.category] += parseFloat(expense.amount)
    })

    incomes.forEach((income) => {
      totalIncomes += parseFloat(income.amount)
    })
  }

  const balance = totalIncomes - totalExpenses

  return {
    totalExpenses,
    totalIncomes,
    balance,
    categoryTotals,
    month,
    year,
  }
}

// Render monthly statistics
async function renderMonthlyStats() {
  const container = document.getElementById("monthly-stats-container")
  const stats = await calculateMonthlyStats()

  if (!stats) {
    const monthName =
      selectedMonth !== null
        ? getMonthName(selectedMonth)
        : getMonthName(new Date().getMonth())
    container.innerHTML = `<p style="color: var(--text-secondary);">No data available for ${monthName} ${selectedYear}.</p>`
    return
  }

  const monthName = getMonthName(stats.month)

  container.innerHTML = `
        <h3 style="margin-bottom: 16px; color: var(--text-primary);">${monthName} ${
    stats.year
  }</h3>
        <div class="stats-summary">
            <div class="stat-card">
                <h3>Total Expenses</h3>
                <div class="value negative">-${formatCurrency(
                  stats.totalExpenses
                )}</div>
            </div>
            <div class="stat-card">
                <h3>Total Income</h3>
                <div class="value positive">+${formatCurrency(
                  stats.totalIncomes
                )}</div>
            </div>
            <div class="stat-card">
                <h3>Balance</h3>
                <div class="value ${
                  stats.balance >= 0 ? "positive" : "negative"
                }">${stats.balance >= 0 ? "+" : ""}${formatCurrency(
    stats.balance
  )}</div>
            </div>
        </div>
        ${
          Object.keys(stats.categoryTotals).length > 0
            ? `
        <div class="category-breakdown">
            <h3 style="margin-bottom: 12px; color: var(--text-secondary);">Expenses by Category</h3>
            ${Object.entries(stats.categoryTotals)
              .map(
                ([category, amount]) => `
                <div class="category-item">
                    <span>${category}</span>
                    <span>-${formatCurrency(amount)}</span>
                </div>
            `
              )
              .join("")}
        </div>
        `
            : ""
        }
    `
}

// Load dashboard
async function loadDashboard() {
  allWeeks = await fetchWeeks()
  renderMonthlyNavigation()
  await renderWeeksGrid()
  await renderMonthlyStats()
  updateReminderBanner()
}

// ============================================
// WEEK DETAILS VIEW
// ============================================

// Open week details
async function openWeekDetails(weekId) {
  currentWeekId = weekId
  const week = allWeeks.find((w) => w.id === weekId)

  if (!week) return

  // Update title
  document.getElementById("week-title").textContent = getWeekLabel(week)

  // Fetch entries
  currentWeekExpenses = await fetchExpenses(weekId)
  currentWeekIncomes = await fetchIncomes(weekId)

  // Render entries
  renderEntries()

  // Switch views
  document.getElementById("dashboard-view").style.display = "none"
  document.getElementById("week-details-view").style.display = "block"
}

// Render entries (expenses and incomes)
function renderEntries() {
  const entriesGrid = document.getElementById("entries-grid")
  entriesGrid.innerHTML = ""

  // Combine expenses and incomes
  const allEntries = [
    ...currentWeekExpenses.map((e) => ({ ...e, type: "expense" })),
    ...currentWeekIncomes.map((i) => ({ ...i, type: "income" })),
  ]

  // Sort by date (most recent first)
  allEntries.sort((a, b) => new Date(b.date) - new Date(a.date))

  if (allEntries.length === 0) {
    entriesGrid.innerHTML =
      '<p style="color: var(--text-secondary); text-align: center; padding: 40px;">No entries yet. Add an expense or income to get started!</p>'
    return
  }

  allEntries.forEach((entry) => {
    const entryCard = document.createElement("div")
    entryCard.className = "entry-card"

    if (entry.type === "expense") {
      entryCard.innerHTML = `
                <div class="entry-info">
                    <div class="entry-date">${formatDate(entry.date)}</div>
                    <div class="entry-category">${entry.category}</div>
                    <div class="entry-description">${
                      entry.description || ""
                    }</div>
                </div>
                <div class="entry-amount negative">-${formatCurrency(
                  entry.amount
                )}</div>
                <div class="entry-actions">
                    <button class="btn-icon" onclick="deleteEntryHandler('expense', '${
                      entry.id
                    }')">🗑️</button>
                </div>
            `
    } else {
      entryCard.innerHTML = `
                <div class="entry-info">
                    <div class="entry-date">${formatDate(entry.date)}</div>
                    <div class="entry-category">💰 Income</div>
                    <div class="entry-description"></div>
                </div>
                <div class="entry-amount positive">+${formatCurrency(
                  entry.amount
                )}</div>
                <div class="entry-actions">
                    <button class="btn-icon" onclick="deleteEntryHandler('income', '${
                      entry.id
                    }')">🗑️</button>
                </div>
            `
    }

    entriesGrid.appendChild(entryCard)
  })
}

// Delete entry handler
async function deleteEntryHandler(type, id) {
  if (!confirm("Are you sure you want to delete this entry?")) {
    return
  }

  let success = false
  if (type === "expense") {
    success = await deleteExpense(id)
    if (success) {
      currentWeekExpenses = await fetchExpenses(currentWeekId)
    }
  } else {
    success = await deleteIncome(id)
    if (success) {
      currentWeekIncomes = await fetchIncomes(currentWeekId)
    }
  }

  if (success) {
    renderEntries()
  }
}

// Delete week handler
async function deleteWeekHandler(weekId) {
  if (
    !confirm(
      "Are you sure you want to delete this week? All associated expenses and incomes will also be deleted."
    )
  ) {
    return
  }

  const success = await deleteWeek(weekId)

  if (success) {
    await loadDashboard()
  }
}

// Show weekly statistics
async function showWeeklyStats() {
  const totalExpenses = currentWeekExpenses.reduce(
    (sum, e) => sum + parseFloat(e.amount),
    0
  )
  const totalIncomes = currentWeekIncomes.reduce(
    (sum, i) => sum + parseFloat(i.amount),
    0
  )
  const balance = totalIncomes - totalExpenses

  // Group expenses by category
  const categoryTotals = {}
  currentWeekExpenses.forEach((expense) => {
    if (!categoryTotals[expense.category]) {
      categoryTotals[expense.category] = 0
    }
    categoryTotals[expense.category] += parseFloat(expense.amount)
  })

  const statsContent = document.getElementById("stats-content")
  statsContent.innerHTML = `
        <div class="stats-summary">
            <div class="stat-card">
                <h3>Total Expenses</h3>
                <div class="value negative">-${formatCurrency(
                  totalExpenses
                )}</div>
            </div>
            <div class="stat-card">
                <h3>Total Income</h3>
                <div class="value positive">+${formatCurrency(
                  totalIncomes
                )}</div>
            </div>
            <div class="stat-card">
                <h3>Balance</h3>
                <div class="value ${balance >= 0 ? "positive" : "negative"}">${
    balance >= 0 ? "+" : ""
  }${formatCurrency(balance)}</div>
            </div>
        </div>
        ${
          Object.keys(categoryTotals).length > 0
            ? `
        <div class="category-breakdown">
            <h3 style="margin-bottom: 12px; color: var(--text-secondary);">Expenses by Category</h3>
            <div class="stats-category-list">
                ${Object.entries(categoryTotals)
                  .map(
                    ([category, amount]) => `
                    <div class="category-item">
                        <span>${category}</span>
                        <span>-${formatCurrency(amount)}</span>
                    </div>
                `
                  )
                  .join("")}
            </div>
        </div>
        `
            : ""
        }
    `

  document.getElementById("stats-modal").style.display = "flex"
}

// ============================================
// MODAL HANDLERS
// ============================================

// Open modal
function openModal(modalId) {
  document.getElementById(modalId).style.display = "flex"
}

// Close modal
function closeModal(modalId) {
  document.getElementById(modalId).style.display = "none"
}

// ============================================
// EVENT LISTENERS
// ============================================

// Dashboard controls
document.getElementById("add-week-btn").addEventListener("click", () => {
  openModal("add-week-modal")
})

document.getElementById("sort-weeks").addEventListener("change", (e) => {
  sortWeeks(e.target.value)
})

// Week details controls
document
  .getElementById("back-to-dashboard-btn")
  .addEventListener("click", () => {
    document.getElementById("week-details-view").style.display = "none"
    document.getElementById("dashboard-view").style.display = "block"
    loadDashboard()
  })

document.getElementById("add-expense-btn").addEventListener("click", () => {
  openModal("add-expense-modal")
})

document.getElementById("add-income-btn").addEventListener("click", () => {
  openModal("add-income-modal")
})

document.getElementById("show-stats-btn").addEventListener("click", () => {
  showWeeklyStats()
})

// Close modal buttons
document
  .getElementById("close-add-week-modal")
  .addEventListener("click", () => {
    closeModal("add-week-modal")
  })

document
  .getElementById("close-add-expense-modal")
  .addEventListener("click", () => {
    closeModal("add-expense-modal")
  })

document
  .getElementById("close-add-income-modal")
  .addEventListener("click", () => {
    closeModal("add-income-modal")
  })

document.getElementById("close-stats-modal").addEventListener("click", () => {
  closeModal("stats-modal")
})

// Close modals when clicking outside
window.addEventListener("click", (e) => {
  if (e.target.classList.contains("modal")) {
    e.target.style.display = "none"
  }
})

// Form submissions
document
  .getElementById("add-week-form")
  .addEventListener("submit", async (e) => {
    e.preventDefault()

    const startDate = document.getElementById("week-start-date").value
    const endDate = document.getElementById("week-end-date").value
    const label = document.getElementById("week-label").value

    const newWeek = await addWeek(startDate, endDate, label)

    if (newWeek) {
      closeModal("add-week-modal")
      e.target.reset()
      loadDashboard()
    }
  })

document
  .getElementById("add-expense-form")
  .addEventListener("submit", async (e) => {
    e.preventDefault()

    const date = document.getElementById("expense-date").value
    const amount = document.getElementById("expense-amount").value
    const category = document.getElementById("expense-category").value
    const description = document.getElementById("expense-description").value

    const newExpense = await addExpense(
      currentWeekId,
      date,
      amount,
      category,
      description
    )

    if (newExpense) {
      closeModal("add-expense-modal")
      e.target.reset()
      currentWeekExpenses = await fetchExpenses(currentWeekId)
      renderEntries()
    }
  })

document
  .getElementById("add-income-form")
  .addEventListener("submit", async (e) => {
    e.preventDefault()

    const date = document.getElementById("income-date").value
    const amount = document.getElementById("income-amount").value

    const newIncome = await addIncome(currentWeekId, date, amount)

    if (newIncome) {
      closeModal("add-income-modal")
      e.target.reset()
      currentWeekIncomes = await fetchIncomes(currentWeekId)
      renderEntries()
    }
  })

// ============================================
// INITIALIZATION
// ============================================

// Load dashboard on page load
document.addEventListener("DOMContentLoaded", () => {
  loadDashboard()
})
