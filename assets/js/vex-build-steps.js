document.querySelectorAll('[data-vex-viewer]').forEach((viewer) => {
  const steps = Array.from(viewer.querySelectorAll('[data-vex-step]'));
  const controls = viewer.querySelector('[data-vex-controls]');
  const previous = controls.querySelector('[data-vex-prev]');
  const next = controls.querySelector('[data-vex-next]');
  const status = controls.querySelector('[data-vex-status]');
  let current = 0;

  function showStep(index, moveFocus) {
    current = index;
    steps.forEach((step, position) => {
      step.hidden = position !== current;
    });
    previous.disabled = current === 0;
    next.disabled = current === steps.length - 1;
    status.textContent = 'Step ' + (current + 1) + ' of ' + steps.length;
    if (moveFocus) {
      steps[current].querySelector('h3').focus({ preventScroll: true });
    }
  }

  previous.addEventListener('click', () => {
    if (current > 0) showStep(current - 1, true);
  });
  next.addEventListener('click', () => {
    if (current < steps.length - 1) showStep(current + 1, true);
  });
  showStep(0, false);
  controls.hidden = false;
});

const printButton = document.querySelector('[data-vex-print]');
if (printButton) printButton.addEventListener('click', () => window.print());
