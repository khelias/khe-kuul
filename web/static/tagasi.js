// A link whose # an app has written as %23 asks for a page that is not there: the globe that it holds is on the front page of the same language.
(function () {
  var link = /^(\/(?:en\/)?)(?:%23)+(1-[0-9A-Za-z]+|[0-9A-Za-z]{3,900}(?:-[0-9A-Za-z]+)?)/i.exec(location.pathname);
  if (link) location.replace(link[1] + '#' + link[2]);
})();
