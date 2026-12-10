# Dependency-light rendering check: uses the same filter as both page templates.
require 'liquid'
require 'yaml'
require_relative '../_plugins/publication_reference'
include Jekyll::PublicationReferenceFilters

reviews = YAML.safe_load(File.read('_data/publication_roles.yaml'))
citations = YAML.safe_load(File.read('_data/citations.yaml'))
reviews.each do |id, review|
  citation = citations.find { |item| item['id'] == id }
  raise "Missing reviewed citation: #{id}" unless citation

  rendered = publication_authors(citation['authors'], [], review).join
  { 'co_first' => 'co-first', 'co_second' => 'co-second', 'corresponding' => 'corresponding' }.each do |key, attribute|
    expected = Array(review[key]).length
    actual = rendered.scan("data-author-role=\"#{attribute}\"").length
    raise "#{id}: expected #{expected} #{key} markers; rendered #{actual}" unless expected == actual
  end
end
['index.md', 'publications/index.md'].each do |path|
  includes = File.read(path).scan(/\{%\s*include citation\.html.*?%\}/m)
  raise "Missing citation rendering in #{path}" if includes.empty?
  raise "Missing author formatting in #{path}" unless includes.all? { |text| text.include?('highlight_authors=true') }
end
puts "Verified authorship rendering for #{reviews.length} citations and both page templates."
