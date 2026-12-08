---
title: Research
nav:
  order: 1
  tooltip: Research areas
---

# {% include icon.html icon="fa-solid fa-microscope" %}{% include t.html key="research.heading" %}

<div class="content-block" markdown="1">
We combine artificial intelligence and atomistic simulation to predict and design functional materials, enabling efficient exploration of complex materials design spaces.

Our methods span deep reinforcement learning, machine-learned interatomic potentials, and automated simulation workflows. We study how materials form, evolve, and function, from chemical bonding and processing to ion and defect transport.

We apply these approaches to electronic heterojunctions, ionic conductors for energy storage, and heterogeneous (electro)catalysts.
</div>

{% include section.html %}

## {% include t.html key="research.agentic_workflows" %}

{% capture text %}

<div class="content-block" markdown="1">
Using large language models (LLMs), we develop scientific AI agents for automated computational workflows. Our goal is to facilitate materials screening and discovery by integrating databases, machine learning models, and high-throughput pipelines.

These agentic workflows are applied to problems in energy, sustainability, and electronic materials.
</div>

{% endcapture %}

{%
  include feature.html
  image="images/research/research_areas1.svg"
  alt="Scientific AI agents and materials screening workflow"
  zoom=true
  text=text
  fit="contain"
%}

{% include section.html %}

## {% include t.html key="research.agentic_simulation" %}

{% capture text %}

<div class="content-block" markdown="1">
We develop agentic atomistic simulation frameworks that overcome the timescale and sampling limitations of conventional atomistic methods. By coupling machine-learned interatomic potentials (MLIPs) with reinforcement learning, we enable efficient exploration of atomic transition pathways.

These approaches are applied to diverse materials phenomena, including ion transport in ionic conductors, phase transformations, and materials processing processes such as thermal annealing.
</div>

{% endcapture %}

{%
  include feature.html
  image="images/research/research_areas2.svg"
  alt="Agentic atomistic simulation framework"
  zoom=true
  flip=true
  style="bare"
  text=text
  fit="contain"
%}

{% include section.html %}

## {% include t.html key="research.modelling" %}

{% capture text %}

<div class="content-block" markdown="1">
We employ first-principles (ab initio) calculations to uncover atomic-scale mechanisms governing materials behavior. We model materials at various scales and combine electronic structure theory, chemical bonding analysis, and ab initio thermodynamics to elucidate reaction mechanisms and establish quantitative structure–property relationships.

We also use ab initio molecular dynamics to analyze the dynamic behavior of materials.
</div>

{% endcapture %}

{%
  include feature.html
  image="images/research/research_areas3.png"
  alt="Electronic structures, charge distribution, and materials selectivity"
  zoom=true
  style="bare"
  text=text
  fit="contain"
%}
