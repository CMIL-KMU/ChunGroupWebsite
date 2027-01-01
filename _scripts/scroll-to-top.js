/* 
  Scroll to top button functionality
  Shows/hides button based on scroll position and handles smooth scroll to top
*/

{
  const onLoad = () => {
    const button = document.getElementById('scroll-to-top');
    if (!button) return;
    const footer = document.querySelector('footer');

    // Show/hide button based on scroll position
    const toggleButton = () => {
      // Keep the floating control above the footer's contact links.
      if (footer) {
        const overlap = Math.max(0, window.innerHeight - footer.getBoundingClientRect().top);
        button.style.marginBottom = Math.min(overlap, Math.max(0, window.innerHeight - 180)) + 'px';
      }
      if (window.scrollY > 300) {
        button.classList.add('visible');
      } else {
        button.classList.remove('visible');
      }
    };

    // Smooth scroll to top
    const scrollToTop = (e) => {
      e.preventDefault();
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    };

    // Event listeners
    window.addEventListener('scroll', toggleButton);
    window.addEventListener('resize', toggleButton);
    button.addEventListener('click', scrollToTop);

    // Initial check
    toggleButton();
  };

  // After page loads
  window.addEventListener('load', onLoad);
}






