<script>
  let { imageFile, color, alt } = $props()
</script>

<div class="mask-wrapper" style="background: {color}">
  <img src={imageFile} {alt} />
</div>

<style>
  .mask-wrapper {
    display: inline-block;
    line-height: 0;
    border-radius: 8px;
    overflow: hidden;
  }
  .mask-wrapper img {
    display: block;
    max-width: 100%;
    height: auto;
    pointer-events: none;
  }
</style>
