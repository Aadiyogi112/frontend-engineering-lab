it('passes the existing production worker harness', () => {
  cy.visit('/scripts/dataset-worker-check.html')
  cy.get('#result', { timeout: 35000 }).should(result => {
    const lines = result.text().trim().split('\n')
    expect(lines, result.text()).to.have.length(4)
    for (const line of lines) expect(line).to.match(/^PASS /)
  })
})
