require 'cgi'

module Jekyll
  module PublicationReferenceFilters
    # Match complete names/declared aliases, including former members. Keep
    # generated citation data untouched so Scholar refreshes retain formatting.
    def publication_authors(authors, members)
      normalize = lambda do |name|
        CGI.unescapeHTML(name.to_s.gsub(/<[^>]*>/, ''))
          .unicode_normalize(:nfkd).gsub(/\p{M}/, '').downcase.gsub(/[^\p{L}\p{N}]/, '')
      end
      roles = {}
      Array(members).each do |member|
        next unless %w[team alumni].include?(member['group'])

        pi = normalize.call(member['name']) == 'hojechun'
        ([member['name']] + Array(member['aliases'])).each do |name|
          key = normalize.call(name)
          roles[key] = pi ? :pi : :member unless key.empty? || roles[key] == :pi
        end
      end
      Array(authors).map do |author|
        role = roles[normalize.call(author)]
        next author unless role

        name = CGI.escapeHTML(CGI.unescapeHTML(author.to_s.gsub(/<[^>]*>/, '')))
        role == :pi ? "<strong><u>#{name}</u></strong>" : "<strong>#{name}</strong>"
      end
    end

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
