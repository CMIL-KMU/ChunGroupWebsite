require 'cgi'

module Jekyll
  module PublicationReferenceFilters
    # Match complete names/declared aliases, including former members. Keep
    # generated citation data untouched so Scholar refreshes retain formatting.
    def publication_authors(authors, members, review = nil)
      normalize = lambda do |name|
        CGI.unescapeHTML(name.to_s.gsub(/<[^>]*>/, ''))
          .unicode_normalize(:nfkd).gsub(/\p{M}/, '').downcase.gsub(/[^\p{L}\p{N}]/, '')
      end
      roles = { 'hojechun' => :pi }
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
        name = CGI.escapeHTML(CGI.unescapeHTML(author.to_s.gsub(/<[^>]*>/, '')))
        name = "<strong><u>#{name}</u></strong>" if role == :pi
        name = "<strong>#{name}</strong>" if role == :member
        if review
          definitions = [
            ['co_first', 'co-first', '†', 'Co-first author'],
            ['co_second', 'co-second', '‡', 'Co-second author'],
            ['corresponding', 'corresponding', '*', 'Corresponding author']
          ]
          definitions.each do |key, css_role, symbol, label|
            next if key == 'corresponding' && review['corresponding_status'] != 'confirmed'
            next if key == 'co_first' && review['co_first_status'] != 'confirmed'
            next unless Array(review[key]).any? { |person| normalize.call(person) == normalize.call(author) }

            name += "<sup class=\"author-role\" data-author-role=\"#{css_role}\" aria-label=\"#{label}\">#{symbol}</sup>"
          end
        end
        name
      end
    end

    # Only explain symbols actually visible (the homepage can abbreviate authors).
    def publication_author_notes(authors)
      text = Array(authors).join
      [['co-first', '† Co-first authors'], ['co-second', '‡ Co-second authors'],
       ['corresponding', '* Corresponding author(s)']].filter_map do |role, label|
        label if text.include?("data-author-role=\"#{role}\"")
      end.join(' · ')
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
