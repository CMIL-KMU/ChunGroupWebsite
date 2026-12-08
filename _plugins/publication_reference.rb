require 'cgi'

module Jekyll
  module PublicationReferenceFilters
    # Scholar stores journal, volume, issue and pages in one publisher string.
    # Keep missing fields absent, and do not treat patent numbers as volumes.
    def publication_reference(citation)
      year = citation['date'].to_s[/\A\d{4}/]
      publisher = CGI.unescapeHTML(citation['publisher'].to_s).strip
      publisher = publisher.sub(/\Anpj\b/i, 'npj')
      publisher = publisher.sub(/,\s*#{Regexp.escape(year)}\z/, '') if year
      result = { 'journal' => publisher, 'year' => year }
      return result if citation['type'] == 'patent'

      parts = publisher.match(/\A(.+?)\s+(\d+)(?:\s*\(([^)]+)\))?(?:,\s*(.+))?\z/)
      if parts
        result.merge!(
          'journal' => parts[1],
          'volume' => parts[2],
          'issue' => parts[3],
          'pages' => parts[4]&.gsub(/(?<=\d)-(?=\d)/, '–')
        )
      end
      result
    end
  end
end

Liquid::Template.register_filter(Jekyll::PublicationReferenceFilters)
