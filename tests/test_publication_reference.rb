require 'minitest/autorun'
require 'liquid'
require_relative '../_plugins/publication_reference'

class PublicationReferenceTest < Minitest::Test
  include Jekyll::PublicationReferenceFilters

  def reference(publisher, type = 'paper')
    publication_reference('publisher' => publisher, 'date' => '2025-07-21', 'type' => type)
  end

  def test_journal_volume_issue_and_pages
    assert_equal({ 'journal' => 'ACS Central Science', 'volume' => '11',
      'issue' => '9', 'pages' => '1558–1572', 'year' => '2025' },
      reference('ACS Central Science 11 (9), 1558-1572'))
  end

  def test_scholar_year_is_not_repeated
    assert_equal '158424', reference('Applied Surface Science 640, 158424, 2025')['pages']
  end

  def test_missing_pages_and_issue_are_not_invented
    assert_nil reference('Scientific Reports 13 (1)')['pages']
    assert_nil reference('Energy Storage Materials 75, 104040')['issue']
  end

  def test_patent_and_preprint_do_not_gain_a_volume
    assert_equal({ 'journal' => 'US Patent 12,494,270', 'year' => '2025' },
      reference('US Patent 12,494,270, 2025', 'patent'))
    assert_equal({ 'journal' => 'arXiv', 'year' => '2025' }, reference('arXiv', 'preprint'))
  end

  def test_entities_and_conference_names
    assert_equal 'ACS Applied Materials & Interfaces', reference('ACS Applied Materials &amp; Interfaces 14 (10), 12156-12167')['journal']
    assert_equal 'NeurIPS 2025 AI for Science Workshop', reference('NeurIPS 2025 AI for Science Workshop, 2025')['journal']
  end

  def test_npj_keeps_its_lowercase_brand_name
    assert_equal 'npj Computational Materials', reference('Npj Computational Materials 10 (1)')['journal']
  end
end
