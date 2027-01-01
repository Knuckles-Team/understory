package io.github.knucklesteam.understory.city

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CityViewModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CityView")

    View(CityView::class) {
      Events("onAsked", "onLink", "onStopped")
      Prop("hostScript") { view: CityView, script: String -> view.open(script) }
      AsyncFunction("answer") { view: CityView, script: String -> view.answer(script) }
      OnViewDestroys { view: CityView -> view.close() }
    }
  }
}
