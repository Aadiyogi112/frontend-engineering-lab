const optimizedTable = '[role="region"][aria-label="Optimized transaction table"]'
const normalTable = '[role="region"][aria-label="Normal transaction table"]'
const theme = '[role="group"][aria-label="Theme"]'
const search = 'input[type="search"]'

function selectMode(mode: 'Normal' | 'Optimized' | 'Compare') {
  cy.contains('label', new RegExp(`^${mode}$`, 'i')).click()
}

function rowContents(region: string) {
  return cy.get<HTMLTableRowElement>(`${region} tbody tr`).should('have.length', 5).then(rows =>
    [...rows].map(row => [...row.cells].map(cell => cell.textContent)),
  )
}

it('keeps filtered and sorted output equivalent across viewing modes and resets selections', () => {
  cy.visit('/')
  selectMode('Optimized')
  cy.get(search).type('  txn-00000  ', { delay: 0 })
  cy.contains('label', /^failed$/i).find('input').check()
  cy.contains('h3', 'No transactions match these selections').should('be.visible')
  cy.contains('label', /^failed$/i).find('input').uncheck()
  cy.contains('label', /success/i).find('input').check()
  cy.contains('label', 'Debit · Outgoing').find('input').check()
  cy.get(`${optimizedTable} table`).should('have.attr', 'aria-rowcount', '6')
  cy.get(`${optimizedTable} button[aria-label="Amount: sort ascending"]`).click()
  cy.get(`${optimizedTable} th[aria-sort="ascending"]`).should('contain.text', 'Amount')
  cy.get(`${optimizedTable} tbody tr`).first().should('contain.text', 'TXN-000004')

  rowContents(optimizedTable).then(optimized => {
    selectMode('Compare')
    cy.contains('Selections are retained above.').should('be.visible')
    cy.get(optimizedTable).should('not.exist')
    selectMode('Normal')
    rowContents(normalTable).should('deep.equal', optimized)
  })

  selectMode('Optimized')
  cy.get(search).clear().type('no-such-transaction', { delay: 0 })
  cy.contains('h3', 'No transactions match these selections').should('be.visible')
  cy.contains('button', 'Reset explorer').click()
  cy.get(search).should('have.value', '')
  cy.contains('label', 'Debit · Outgoing').find('input').should('not.be.checked')
  cy.contains('label', /success/i).find('input').should('not.be.checked')
  cy.get(`${optimizedTable} th[aria-sort="descending"]`).should('contain.text', 'Date')
  cy.get(`${optimizedTable} table`).should('have.attr', 'aria-rowcount', '10001')
})

it('navigates by keyboard and reaches both ends of a virtualized 50K dataset', () => {
  cy.visit('/')
  cy.press(Cypress.Keyboard.Keys.TAB)
  cy.focused().should('contain.text', 'Skip to main content')
  cy.press(Cypress.Keyboard.Keys.ENTER)
  cy.focused().should('have.attr', 'id', 'main-content')
  cy.get('a[href="#transaction-explorer"]:visible').click()
  cy.focused().should('have.attr', 'id', 'transaction-explorer')
  selectMode('Optimized')
  cy.contains('label', /^Dataset/).find('select').first().select('50000')
  cy.get(`${optimizedTable} table`).should('have.attr', 'aria-rowcount', '50001')
  cy.get(`${optimizedTable} tbody tr`).should(rows => {
    expect(rows.length).to.be.greaterThan(0).and.lessThan(100)
  })

  cy.get(optimizedTable).focus().should('have.attr', 'aria-describedby')
  cy.press(Cypress.Keyboard.Keys.END)
  cy.get(`${optimizedTable} tr[aria-rowindex="50001"]`).should('exist')
  cy.get(`${optimizedTable} tr[aria-rowindex="2"]`).should('not.exist')
  cy.press(Cypress.Keyboard.Keys.HOME)
  cy.get(`${optimizedTable} tr[aria-rowindex="2"]`).should('exist')
  cy.get(optimizedTable).should('have.prop', 'scrollTop', 0)
})

it('holds the theme and explorer during a benchmark and restores them after table cleanup', () => {
  cy.visit('/')
  selectMode('Compare')
  cy.get(theme).contains('button', 'Dark').click()
  cy.get('html').should('have.attr', 'data-theme', 'dark')
  cy.contains('label', /Measured repetitions/).find('input').clear().type('1')
  cy.contains('label', /Warm-ups per implementation/).find('input').clear().type('0')
  cy.contains('button', 'Review and run').click()
  cy.get('dialog[open]').contains('button', 'Continue').click()
  cy.get(theme).contains('button', 'Dark').should('be.disabled')
  cy.contains('Explorer paused; settings are held constant').should('exist')
  cy.contains('[role="status"]', 'Run completed. Table cleanup completed.', { timeout: 45000 }).should('exist')
  cy.get('[aria-label="Benchmark table surface"]').find('table').should('not.exist')
  cy.get(search).should('be.enabled')
  cy.get(theme).contains('button', 'System').should('be.enabled').click()
  cy.get(theme).contains('button', 'System').should('have.attr', 'aria-pressed', 'true')
})
